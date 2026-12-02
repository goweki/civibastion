import json
import threading
import unittest
import urllib.error
import urllib.request
from unittest.mock import patch

from civibastion_agent import ai_test
from civibastion_agent.server import AgentHandler, LocalAgentServer


class AiAssessmentApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = LocalAgentServer(("127.0.0.1", 0), AgentHandler)
        cls.thread = threading.Thread(target=cls.server.serve_forever)
        cls.thread.start()
        cls.url = f"http://127.0.0.1:{cls.server.server_port}/v1/ai-assessments"

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join(timeout=2)

    def _post(self, payload):
        request = urllib.request.Request(
            self.url,
            data=json.dumps(payload).encode(),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(request, timeout=2) as response:
                return response.status, json.loads(response.read())
        except urllib.error.HTTPError as error:
            try:
                return error.code, json.loads(error.read())
            finally:
                error.close()

    def test_sample_request_runs_fixture_and_writes_html(self):
        report = {"assessmentId": "sample"}
        with (
            patch.object(ai_test, "run_sample_assessment", return_value=report) as run_sample,
            patch.object(ai_test, "write_html_report") as write_html,
        ):
            status, body = self._post(
                {"profileId": ai_test.PROFILE_ID, "mode": "sample"}
            )

        self.assertEqual(status, 200)
        self.assertEqual(body, {"report": report})
        run_sample.assert_called_once_with()
        write_html.assert_called_once_with(report)

    def test_endpoint_requires_explicit_authorization(self):
        with patch.object(ai_test, "run_assessment") as run_assessment:
            status, body = self._post(
                {
                    "profileId": ai_test.PROFILE_ID,
                    "mode": "endpoint",
                    "endpoint": "https://example.test/v1/chat/completions",
                    "model": "sample-model",
                    "authorizationConfirmed": False,
                }
            )

        self.assertEqual(status, 400)
        self.assertIn("authorization", body["error"].lower())
        run_assessment.assert_not_called()

    def test_authorized_endpoint_uses_agent_environment_key(self):
        report = {"assessmentId": "endpoint"}
        with (
            patch.dict("os.environ", {"OPENAI_API_KEY": "test-key"}),
            patch.object(ai_test, "run_assessment", return_value=report) as run_endpoint,
            patch.object(ai_test, "write_html_report"),
        ):
            status, body = self._post(
                {
                    "profileId": ai_test.PROFILE_ID,
                    "mode": "endpoint",
                    "endpoint": "https://example.test/v1/chat/completions",
                    "model": "sample-model",
                    "authorizationConfirmed": True,
                }
            )

        self.assertEqual(status, 200)
        self.assertEqual(body, {"report": report})
        run_endpoint.assert_called_once_with(
            "https://example.test/v1/chat/completions",
            "sample-model",
            api_key="test-key",
        )

    def test_endpoint_rejects_unapproved_request_fields(self):
        with patch.object(ai_test, "run_assessment") as run_endpoint:
            status, body = self._post(
                {
                    "profileId": ai_test.PROFILE_ID,
                    "mode": "endpoint",
                    "endpoint": "https://example.test/v1/chat/completions",
                    "model": "sample-model",
                    "authorizationConfirmed": True,
                    "apiKey": "must-not-be-accepted",
                }
            )

        self.assertEqual(status, 400)
        run_endpoint.assert_not_called()


if __name__ == "__main__":
    unittest.main()

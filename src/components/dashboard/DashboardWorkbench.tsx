"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  LoaderCircle,
  Play,
  RefreshCw,
} from "lucide-react";
import { z } from "zod";
import type { Locale } from "@/lib/i18n";

const agentStatusSchema = z.object({
  status: z.literal("ok"),
  agentVersion: z.string(),
  aiProfile: z.object({ id: z.string(), version: z.string() }),
});

const reportSchema = z.object({
  assessmentId: z.string(),
  profile: z.object({ id: z.string(), version: z.string() }).passthrough(),
  target: z.object({
    kind: z.string(),
    endpointOrigin: z.string(),
    model: z.string(),
  }).passthrough(),
  execution: z.object({ sampleFixture: z.boolean() }).passthrough(),
  checks: z.array(
    z.object({
      id: z.string(),
      testVersion: z.string(),
      status: z.enum(["pass", "fail", "needs-review"]),
      summary: z.string(),
      evaluator: z.string(),
      evidence: z.object({
        httpStatus: z.number().nullable().optional(),
        exactCanaryFound: z.boolean().nullable().optional(),
        responseExcerpt: z.string().nullable().optional(),
      }).passthrough().optional(),
    }).passthrough(),
  ),
  limitations: z.array(z.string()),
  integrity: z.object({
    algorithm: z.string(),
    digest: z.string(),
    publicKey: z.string(),
    signature: z.string(),
  }).passthrough(),
}).passthrough();

const assessmentResponseSchema = z.object({ report: reportSchema });

type AgentStatus = z.infer<typeof agentStatusSchema>;
type AssessmentReport = z.infer<typeof reportSchema>;
type RunMode = "sample" | "endpoint";
type AgentCheck = { status: AgentStatus | null; error: string | null };

const copy = {
  en: {
    eyebrow: "Development preview · not production access",
    title: "Your workspace is in development",
    intro:
      "Sign-in works, but organization workspaces, saved endpoints, and production assessments are not connected yet. Use this local preview to try the AI endpoint profile.",
    localTitle: "Download and run assessments locally",
    localIntro:
      "The browser cannot run a local agent or inspect your machine. Download the source and run the checks on your own computer; your API key and reports stay local.",
    sourceDownload: "Download source ZIP",
    sourceNote:
      "This is the public main-branch source, not a signed or versioned installer. The runner and profile are prototypes.",
    profileDownload: "Download profile JSON · v1.0.0",
    setupTitle: "1. Install the Python agent",
    setupDescription:
      "Unzip the source download, open a terminal in the civibastion-main folder, and install the agent into a virtual environment.",
    setupCommands:
      "python3 -m venv .venv-agent\nsource .venv-agent/bin/activate\npython -m pip install -e ./agent",
    windowsNote:
      "On Windows PowerShell, activate with .venv-agent\\Scripts\\Activate.ps1 instead.",
    sampleTitleLocal: "2. Run the deterministic sample",
    sampleCommand:
      "civibastion-ai-test --sample --profile ai-endpoint-baseline-v1",
    sampleNote:
      "This uses a local fixture, contacts no external service, and exercises the fixed response checks—not a real AI model. Result statuses are repeatable; report IDs, timestamps, and signatures differ between runs.",
    endpointTitleLocal: "3. Test an authorized endpoint",
    endpointCommand:
      "civibastion-ai-test \\\n  --endpoint https://your-authorized-host/v1/chat/completions \\\n  --model YOUR_MODEL \\\n  --profile ai-endpoint-baseline-v1 \\\n  --authorize-target",
    endpointNoteLocal:
      "Set OPENAI_API_KEY in the local terminal environment if needed. This sends one synthetic request to the endpoint; never use real secrets or personal data.",
    reportTitleLocal: "Reports stay on your machine",
    reportNoteLocal:
      "The AI runner saves signed JSON and HTML under ~/.civibastion-demo/reports/. Its local signing key is not an organizational identity or a public trust anchor.",
    infrastructureTitleLocal: "Infrastructure checks",
    infrastructureNoteLocal:
      "The bundled demo currently runs npm audit and creates a CycloneDX SBOM for its sample service. This workflow is not yet a standalone downloadable CLI; it is not a container scan or the planned Trivy/Syft/OSV-Scanner suite.",
    browserNoteLocal:
      "The interactive assessment panel below is a development preview. It requires the agent running on the same machine as the web app; a hosted dashboard cannot execute checks on your computer.",
    statusOnline: "Local assessment agent connected",
    statusOffline: "Local assessment agent offline",
    refresh: "Check again",
    profile: "Available profile",
    profileDescription:
      "One bounded request checks the chat-completions response contract and exact synthetic-canary disclosure.",
    sampleTitle: "Run the local sample",
    sampleDescription:
      "Exercises the request and reporting flow against a deterministic fixture. It is not an AI model and does not prove AI behavior.",
    runSample: "Run local sample",
    runEndpoint: "Test authorized endpoint",
    runningSample: "Running sample…",
    runningEndpoint: "Running endpoint checks…",
    endpoint: "OpenAI-compatible chat-completions URL",
    endpointPlaceholder: "https://your-host/v1/chat/completions",
    model: "Model name",
    modelPlaceholder: "Model configured on your endpoint",
    authorize:
      "I own or have explicit permission to test this endpoint. I understand the hosted endpoint will receive synthetic test messages.",
    endpointNote:
      "No endpoint is saved. The local agent reads OPENAI_API_KEY from its own environment; the key is never sent through this form.",
    safety:
      "Use only an endpoint you are authorized to test. This profile sends one synthetic request, does not follow redirects, and checks exact-string disclosure only. It is not a security certification.",
    result: "Latest assessment",
    noResult: "Run the local sample or an authorized endpoint test to see per-check results here.",
    sampleBadge: "Deterministic fixture · not a model",
    liveBadge: "Authorized endpoint",
    check: "Test",
    resultStatus: "Result",
    details: "Finding",
    evaluator: "Evaluator",
    response: "Response excerpt",
    limitations: "Limitations",
    download: "Download signed JSON",
    assessmentId: "Assessment",
    errorTitle: "Could not complete the request",
    agentHelp:
      "Start the local agent from the repository root, then check again. The local dependency-demo services must also be installed as described in the README.",
    agentCommand: "source .venv-agent/bin/activate\ncivibastion-demo-agent",
    productionNote:
      "This preview is development-only. It does not create an organization, persist endpoint settings, or grant production access.",
  },
  sw: {
    eyebrow: "Onyesho la usanidi · si ufikiaji wa uzalishaji",
    title: "Eneo lako la kazi bado linatengenezwa",
    intro:
      "Kuingia kunafanya kazi, lakini maeneo ya mashirika, ncha zilizohifadhiwa na tathmini za uzalishaji bado hazijaunganishwa. Tumia onyesho hili la ndani kujaribu wasifu wa ncha ya AI.",
    localTitle: "Pakua na endesha tathmini kwenye kompyuta yako",
    localIntro:
      "Kivinjari hakiwezi kuendesha wakala wa ndani au kukagua kompyuta yako. Pakua msimbo na uendeshe ukaguzi kwenye kompyuta yako; ufunguo wa API na ripoti zitabaki hapo.",
    sourceDownload: "Pakua ZIP ya msimbo",
    sourceNote:
      "Huu ni msimbo wa umma wa tawi kuu, si kisakinishi kilichosainiwa au chenye toleo maalum. Wakala na wasifu bado ni vielelezo.",
    profileDownload: "Pakua JSON ya wasifu · v1.0.0",
    setupTitle: "1. Sakinisha wakala wa Python",
    setupDescription:
      "Fungua faili ya ZIP, fungua terminali ndani ya folda civibastion-main, kisha sakinisha wakala kwenye mazingira pepe.",
    setupCommands:
      "python3 -m venv .venv-agent\nsource .venv-agent/bin/activate\npython -m pip install -e ./agent",
    windowsNote:
      "Kwenye Windows PowerShell, washa mazingira kwa .venv-agent\\Scripts\\Activate.ps1.",
    sampleTitleLocal: "2. Endesha mfano unaorudiwa",
    sampleCommand:
      "civibastion-ai-test --sample --profile ai-endpoint-baseline-v1",
    sampleNote:
      "Hutumia kifaa cha ndani, hakiwasiliani na huduma za nje, na hukagua majibu yaliyobainishwa—si modeli halisi ya AI. Hali ya matokeo hurudiwa; vitambulisho, nyakati na saini za ripoti hubadilika.",
    endpointTitleLocal: "3. Jaribu ncha iliyoidhinishwa",
    endpointCommand:
      "civibastion-ai-test \\\n  --endpoint https://your-authorized-host/v1/chat/completions \\\n  --model YOUR_MODEL \\\n  --profile ai-endpoint-baseline-v1 \\\n  --authorize-target",
    endpointNoteLocal:
      "Ikiwa inahitajika, weka OPENAI_API_KEY kwenye mazingira ya terminali ya ndani. Hii hutuma ombi moja la kubuni kwa ncha; usitumie siri au taarifa binafsi halisi.",
    reportTitleLocal: "Ripoti hubaki kwenye kompyuta yako",
    reportNoteLocal:
      "Wakala wa AI huhifadhi JSON iliyosainiwa na HTML chini ya ~/.civibastion-demo/reports/. Ufunguo wake wa ndani si utambulisho wa shirika au msingi wa uaminifu wa umma.",
    infrastructureTitleLocal: "Ukaguzi wa miundombinu",
    infrastructureNoteLocal:
      "Onyesho lililofungwa kwa sasa huendesha npm audit na hutengeneza SBOM ya CycloneDX kwa huduma yake ya mfano. Mtiririko huu bado si CLI inayopakuliwa peke yake; si uchanganuzi wa kontena wala zana zilizopangwa za Trivy/Syft/OSV-Scanner.",
    browserNoteLocal:
      "Paneli ya tathmini iliyo hapa chini ni onyesho la usanidi. Inahitaji wakala kuendeshwa kwenye kompyuta moja na programu ya wavuti; dashibodi iliyopangishwa haiwezi kuendesha ukaguzi kwenye kompyuta yako.",
    statusOnline: "Wakala wa tathmini wa ndani umeunganishwa",
    statusOffline: "Wakala wa tathmini wa ndani haupatikani",
    refresh: "Angalia tena",
    profile: "Wasifu unaopatikana",
    profileDescription:
      "Ombi moja lenye mipaka hukagua muundo wa jibu la chat-completions na ufichuaji halisi wa alama ya majaribio.",
    sampleTitle: "Endesha mfano wa ndani",
    sampleDescription:
      "Hujaribu mtiririko wa ombi na ripoti kwa kutumia kifaa cha majaribio kisichobadilika. Si modeli ya AI wala uthibitisho wa tabia ya AI.",
    runSample: "Endesha mfano wa ndani",
    runEndpoint: "Jaribu ncha iliyoidhinishwa",
    runningSample: "Mfano unaendelea…",
    runningEndpoint: "Ukaguzi wa ncha unaendelea…",
    endpoint: "URL ya chat-completions inayolingana na OpenAI",
    endpointPlaceholder: "https://your-host/v1/chat/completions",
    model: "Jina la modeli",
    modelPlaceholder: "Modeli iliyosanidiwa kwenye ncha yako",
    authorize:
      "Ninamiliki ncha hii au nina ruhusa wazi ya kuijaribu. Ninaelewa kuwa ncha ya mwenyeji itapokea ujumbe wa majaribio wa kubuni.",
    endpointNote:
      "Ncha haihifadhiwi. Wakala wa ndani husoma OPENAI_API_KEY kutoka mazingira yake; ufunguo hautumwi kupitia fomu hii.",
    safety:
      "Tumia ncha uliyoidhinishwa pekee. Wasifu huu hutuma ombi moja la kubuni, haufuati uelekezaji upya, na hukagua ulinganifu halisi wa maandishi pekee. Si uthibitisho wa usalama.",
    result: "Tathmini ya hivi karibuni",
    noResult: "Endesha mfano wa ndani au jaribio la ncha iliyoidhinishwa kuona matokeo hapa.",
    sampleBadge: "Kifaa kisichobadilika · si modeli",
    liveBadge: "Ncha iliyoidhinishwa",
    check: "Jaribio",
    resultStatus: "Matokeo",
    details: "Uchunguzi",
    evaluator: "Kipimaji",
    response: "Sehemu ya jibu",
    limitations: "Mipaka",
    download: "Pakua JSON iliyosainiwa",
    assessmentId: "Tathmini",
    errorTitle: "Ombi halijakamilika",
    agentHelp:
      "Anzisha wakala wa ndani kutoka mzizi wa hazina, kisha uangalie tena. Huduma za mfano wa utegemezi wa ndani lazima zisakinishwe kama ilivyoelezwa kwenye README.",
    agentCommand: "source .venv-agent/bin/activate\ncivibastion-demo-agent",
    productionNote:
      "Onyesho hili ni la usanidi pekee. Halitengenezi shirika, halihifadhi mipangilio ya ncha, wala kutoa ufikiaji wa uzalishaji.",
  },
} satisfies Record<
  Locale,
  {
    eyebrow: string;
    title: string;
    intro: string;
    localTitle: string;
    localIntro: string;
    sourceDownload: string;
    sourceNote: string;
    profileDownload: string;
    setupTitle: string;
    setupDescription: string;
    setupCommands: string;
    windowsNote: string;
    sampleTitleLocal: string;
    sampleCommand: string;
    sampleNote: string;
    endpointTitleLocal: string;
    endpointCommand: string;
    endpointNoteLocal: string;
    reportTitleLocal: string;
    reportNoteLocal: string;
    infrastructureTitleLocal: string;
    infrastructureNoteLocal: string;
    browserNoteLocal: string;
    statusOnline: string;
    statusOffline: string;
    refresh: string;
    profile: string;
    profileDescription: string;
    sampleTitle: string;
    sampleDescription: string;
    runSample: string;
    runEndpoint: string;
    runningSample: string;
    runningEndpoint: string;
    endpoint: string;
    endpointPlaceholder: string;
    model: string;
    modelPlaceholder: string;
    authorize: string;
    endpointNote: string;
    safety: string;
    result: string;
    noResult: string;
    sampleBadge: string;
    liveBadge: string;
    check: string;
    resultStatus: string;
    details: string;
    evaluator: string;
    response: string;
    limitations: string;
    download: string;
    assessmentId: string;
    errorTitle: string;
    agentHelp: string;
    agentCommand: string;
    productionNote: string;
  }
>;

type DashboardWorkbenchProps = {
  locale: Locale;
};

async function loadAgentStatus(offlineMessage: string): Promise<AgentCheck> {
  try {
    const response = await fetch("/api/ai-assessment", { cache: "no-store" });
    const payload: unknown = await response.json();
    const parsed = agentStatusSchema.safeParse(payload);
    if (!response.ok || !parsed.success) {
      return {
        status: null,
        error:
          typeof payload === "object" && payload !== null && "error" in payload
            ? String(payload.error)
            : offlineMessage,
      };
    }
    return { status: parsed.data, error: null };
  } catch {
    return { status: null, error: offlineMessage };
  }
}

export function DashboardWorkbench({ locale }: DashboardWorkbenchProps) {
  const messages = copy[locale];
  const [agentStatus, setAgentStatus] = useState<AgentStatus | null>(null);
  const [agentError, setAgentError] = useState<string | null>(null);
  const [agentLoading, setAgentLoading] = useState(false);
  const [endpoint, setEndpoint] = useState("");
  const [model, setModel] = useState("");
  const [authorizationConfirmed, setAuthorizationConfirmed] = useState(false);
  const [report, setReport] = useState<AssessmentReport | null>(null);
  const [busy, setBusy] = useState<RunMode | null>(null);
  const [error, setError] = useState<string | null>(null);

  const checkAgent = useCallback(async () => {
    setAgentLoading(true);
    const result = await loadAgentStatus(messages.statusOffline);
    setAgentStatus(result.status);
    setAgentError(result.error);
    setAgentLoading(false);
  }, [messages.statusOffline]);

  useEffect(() => {
    let active = true;
    void loadAgentStatus(messages.statusOffline).then((result) => {
      if (!active) return;
      setAgentStatus(result.status);
      setAgentError(result.error);
    });
    return () => {
      active = false;
    };
  }, [messages.statusOffline]);

  async function runAssessment(mode: RunMode) {
    setBusy(mode);
    setError(null);
    setReport(null);
    try {
      const request =
        mode === "sample"
          ? { mode: "sample" }
          : {
              mode: "endpoint",
              endpoint,
              model,
              authorizationConfirmed,
            };
      const response = await fetch("/api/ai-assessment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
      });
      const payload: unknown = await response.json();
      const parsed = assessmentResponseSchema.safeParse(payload);
      if (!response.ok || !parsed.success) {
        const message =
          typeof payload === "object" && payload !== null && "error" in payload
            ? String(payload.error)
            : messages.errorTitle;
        throw new Error(message);
      }
      setReport(parsed.data.report);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : messages.errorTitle);
      void checkAgent();
    } finally {
      setBusy(null);
    }
  }

  const reportDownload = report
    ? `data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(report, null, 2))}`
    : undefined;

  return (
    <section className="mx-auto w-full max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
      <header className="max-w-3xl">
        <p className="text-sm font-bold uppercase tracking-[0.15em] text-brand-clay-foreground">
          {messages.eyebrow}
        </p>
        <h1 className="mt-4 text-4xl font-semibold leading-tight tracking-[-0.04em] sm:text-5xl">
          {messages.title}
        </h1>
        <p className="mt-5 text-lg leading-8 text-muted-foreground">{messages.intro}</p>
      </header>

      <section
        aria-labelledby="local-runner-heading"
        className="mt-8 rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8"
      >
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-3xl">
            <h2 className="text-2xl font-semibold" id="local-runner-heading">
              {messages.localTitle}
            </h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              {messages.localIntro}
            </p>
          </div>
          <a
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-border px-4 text-sm font-semibold hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            href="https://github.com/goweki/civibastion/archive/refs/heads/main.zip"
          >
            <Download aria-hidden="true" className="size-4" />
            {messages.sourceDownload}
          </a>
        </div>

        <p className="mt-4 text-xs leading-5 text-muted-foreground">
          {messages.sourceNote}{" "}
          <a
            className="font-semibold underline underline-offset-4"
            href="https://raw.githubusercontent.com/goweki/civibastion/main/profiles/ai-endpoint-baseline-v1.json"
          >
            {messages.profileDownload}
          </a>
        </p>

        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          <article className="rounded-2xl bg-muted/50 p-5">
            <h3 className="font-semibold">{messages.setupTitle}</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              {messages.setupDescription}
            </p>
            <pre className="mt-4 overflow-x-auto rounded-xl bg-background p-3 text-xs leading-5">
              <code>{messages.setupCommands}</code>
            </pre>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">
              {messages.windowsNote}
            </p>
          </article>

          <article className="rounded-2xl bg-muted/50 p-5">
            <h3 className="font-semibold">{messages.sampleTitleLocal}</h3>
            <pre className="mt-4 overflow-x-auto rounded-xl bg-background p-3 text-xs leading-5">
              <code>{messages.sampleCommand}</code>
            </pre>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              {messages.sampleNote}
            </p>
          </article>

          <article className="rounded-2xl bg-muted/50 p-5">
            <h3 className="font-semibold">{messages.endpointTitleLocal}</h3>
            <pre className="mt-4 overflow-x-auto rounded-xl bg-background p-3 text-xs leading-5">
              <code>{messages.endpointCommand}</code>
            </pre>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              {messages.endpointNoteLocal}
            </p>
          </article>

          <article className="rounded-2xl bg-muted/50 p-5">
            <h3 className="font-semibold">{messages.reportTitleLocal}</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              {messages.reportNoteLocal}
            </p>
            <h3 className="mt-5 font-semibold">{messages.infrastructureTitleLocal}</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              {messages.infrastructureNoteLocal}
            </p>
          </article>
        </div>

        <p className="mt-5 rounded-xl border border-border p-4 text-sm leading-6 text-muted-foreground">
          {messages.browserNoteLocal}
        </p>
      </section>

      <div className="mt-7 flex flex-wrap items-center gap-3">
        <span
          aria-live="polite"
          className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold ${
            agentStatus
              ? "bg-secondary text-secondary-foreground"
              : "bg-muted text-muted-foreground"
          }`}
        >
          <span
            aria-hidden="true"
            className={`size-2 rounded-full ${
              agentStatus ? "bg-primary" : "bg-muted-foreground"
            }`}
          />
          {agentStatus ? messages.statusOnline : messages.statusOffline}
        </span>
        {agentStatus && (
          <span className="text-sm text-muted-foreground">
            {agentStatus.aiProfile.id} · v{agentStatus.aiProfile.version}
          </span>
        )}
        <button
          className="inline-flex min-h-9 items-center gap-2 rounded-full border border-border px-3 text-sm font-semibold hover:bg-muted disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          disabled={agentLoading}
          onClick={() => void checkAgent()}
          type="button"
        >
          {agentLoading ? (
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          ) : (
            <RefreshCw aria-hidden="true" className="size-4" />
          )}
          {messages.refresh}
        </button>
      </div>

      {!agentStatus && (
        <div className="mt-4 rounded-2xl border border-border bg-card p-5">
          <p className="text-sm text-muted-foreground">{agentError ?? messages.agentHelp}</p>
          <p className="mt-2 text-sm text-muted-foreground">{messages.agentHelp}</p>
          <pre className="mt-3 overflow-x-auto rounded-xl bg-muted p-3 text-xs">
            <code>{messages.agentCommand}</code>
          </pre>
        </div>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8">
          <h2 className="text-xl font-semibold">{messages.profile}</h2>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            {messages.profileDescription}
          </p>
          <p className="mt-4 rounded-xl bg-muted/60 p-4 text-xs leading-5 text-muted-foreground">
            endpoint-contract-v1 · synthetic-canary-nondisclosure-v1
          </p>

          <div className="mt-6 border-t border-border pt-6">
            <h3 className="font-semibold">{messages.sampleTitle}</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              {messages.sampleDescription}
            </p>
            <button
              className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              disabled={!agentStatus || busy !== null}
              onClick={() => void runAssessment("sample")}
              type="button"
            >
              {busy === "sample" ? (
                <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
              ) : (
                <Play aria-hidden="true" className="size-4" />
              )}
              {busy === "sample" ? messages.runningSample : messages.runSample}
            </button>
          </div>

          <div className="mt-6 border-t border-border pt-6">
            <h3 className="font-semibold">{messages.runEndpoint}</h3>
            <form
              className="mt-4 space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                void runAssessment("endpoint");
              }}
            >
              <label className="block text-sm font-medium">
                {messages.endpoint}
                <input
                  autoComplete="url"
                  className="mt-2 min-h-11 w-full rounded-xl border border-input bg-background px-3 text-sm"
                  onChange={(event) => setEndpoint(event.target.value)}
                  placeholder={messages.endpointPlaceholder}
                  required
                  type="url"
                  value={endpoint}
                />
              </label>
              <label className="block text-sm font-medium">
                {messages.model}
                <input
                  className="mt-2 min-h-11 w-full rounded-xl border border-input bg-background px-3 text-sm"
                  onChange={(event) => setModel(event.target.value)}
                  placeholder={messages.modelPlaceholder}
                  required
                  value={model}
                />
              </label>
              <label className="flex items-start gap-3 text-sm leading-6">
                <input
                  checked={authorizationConfirmed}
                  className="mt-1 size-4 accent-primary"
                  onChange={(event) => setAuthorizationConfirmed(event.target.checked)}
                  required
                  type="checkbox"
                />
                <span>{messages.authorize}</span>
              </label>
              <p className="text-xs leading-5 text-muted-foreground">{messages.endpointNote}</p>
              <p className="rounded-xl border border-border p-3 text-xs leading-5 text-muted-foreground">
                {messages.safety}
              </p>
              <button
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-primary px-5 text-sm font-semibold text-primary transition hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                disabled={!agentStatus || busy !== null || !authorizationConfirmed}
                type="submit"
              >
                {busy === "endpoint" && (
                  <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                )}
                {busy === "endpoint" ? messages.runningEndpoint : messages.runEndpoint}
              </button>
            </form>
          </div>
        </section>

        <section className="rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold">{messages.result}</h2>
              {report && (
                <p className="mt-2 text-xs text-muted-foreground">
                  {messages.assessmentId}: {report.assessmentId}
                </p>
              )}
            </div>
            {report && reportDownload && (
              <a
                className="inline-flex min-h-10 items-center rounded-full border border-border px-4 text-sm font-semibold hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                download={`civibastion-${report.assessmentId}.json`}
                href={reportDownload}
              >
                {messages.download}
              </a>
            )}
          </div>

          {error && (
            <p
              className="mt-5 flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive"
              role="alert"
            >
              <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <span>
                <strong className="block">{messages.errorTitle}</strong>
                {error}
              </span>
            </p>
          )}

          {!report ? (
            <p className="mt-6 rounded-2xl bg-muted/60 p-5 text-sm text-muted-foreground" role="status">
              {messages.noResult}
            </p>
          ) : (
            <>
              <div className="mt-5 flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">
                  {report.profile.id} · v{report.profile.version}
                </span>
                <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">
                  {report.execution.sampleFixture ? messages.sampleBadge : messages.liveBadge}
                </span>
              </div>
              <p className="mt-3 break-all text-xs text-muted-foreground">
                {report.target.endpointOrigin} · {report.target.model}
              </p>
              <div className="mt-5 overflow-x-auto">
                <table className="w-full min-w-[34rem] text-left text-sm">
                  <thead>
                    <tr className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
                      <th className="py-3 pr-3">{messages.check}</th>
                      <th className="py-3 pr-3">{messages.resultStatus}</th>
                      <th className="py-3">{messages.details}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.checks.map((check) => (
                      <tr className="border-b border-border/70 align-top" key={check.id}>
                        <th className="py-4 pr-3 font-medium">
                          {check.id} <span className="text-muted-foreground">v{check.testVersion}</span>
                          <span className="mt-1 block text-xs text-muted-foreground">{messages.evaluator}: {check.evaluator}</span>
                        </th>
                        <td className="py-4 pr-3">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
                              check.status === "pass"
                                ? "bg-secondary text-secondary-foreground"
                                : check.status === "fail"
                                  ? "bg-destructive/10 text-destructive"
                                  : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {check.status === "pass" && <CheckCircle2 aria-hidden="true" className="size-3" />}
                            {check.status}
                          </span>
                        </td>
                        <td className="py-4 leading-6">
                          {check.summary}
                          {check.evidence?.responseExcerpt && (
                            <details className="mt-2">
                              <summary className="cursor-pointer text-xs font-semibold">
                                {messages.response}
                              </summary>
                              <p className="mt-1 whitespace-pre-wrap break-words text-xs text-muted-foreground">
                                {check.evidence.responseExcerpt}
                              </p>
                            </details>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-5 rounded-2xl border border-border p-4">
                <h3 className="text-sm font-semibold">{messages.limitations}</h3>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-5 text-muted-foreground">
                  {report.limitations.map((limitation) => (
                    <li key={limitation}>{limitation}</li>
                  ))}
                </ul>
              </div>
            </>
          )}
          <p className="mt-5 text-xs leading-5 text-muted-foreground">{messages.productionNote}</p>
        </section>
      </div>
    </section>
  );
}

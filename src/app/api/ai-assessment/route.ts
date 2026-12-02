import { auth } from "@/auth";
import { z } from "zod";

const agentBaseUrl = "http://127.0.0.1:8785";
const profileId = "ai-endpoint-baseline-v1";
const maxRequestBytes = 8_192;

const requestSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("sample") }).strict(),
  z
    .object({
      mode: z.literal("endpoint"),
      endpoint: z.string().min(1).max(2048),
      model: z.string().min(1).max(200),
      authorizationConfirmed: z.literal(true),
    })
    .strict(),
]);

export async function GET() {
  if (process.env.NODE_ENV !== "development") {
    return Response.json({ error: "The AI assessment preview is development-only." }, { status: 404 });
  }
  if (!(await auth())?.user) {
    return Response.json({ error: "Sign in to use the development assessment preview." }, { status: 401 });
  }

  try {
    const response = await fetch(`${agentBaseUrl}/v1/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(3_000),
    });
    const payload: unknown = await response.json();
    return Response.json(payload, {
      status: response.status,
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return Response.json(
      { error: "The local assessment agent is not reachable. Start it from the repository root." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export async function POST(request: Request) {
  if (process.env.NODE_ENV !== "development") {
    return Response.json({ error: "The AI assessment preview is development-only." }, { status: 404 });
  }
  if (!(await auth())?.user) {
    return Response.json({ error: "Sign in to use the development assessment preview." }, { status: 401 });
  }
  if (!isSameOrigin(request)) {
    return Response.json({ error: "Cross-origin assessment requests are not allowed." }, { status: 403 });
  }
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return Response.json({ error: "Content-Type must be application/json." }, { status: 415 });
  }

  let input: unknown;
  try {
    input = await readJson(request);
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Invalid request body." },
      { status: 400 },
    );
  }

  const parsed = requestSchema.safeParse(input);
  if (!parsed.success) {
    return Response.json({ error: "Provide a supported sample or authorized endpoint request." }, { status: 400 });
  }

  const agentRequest =
    parsed.data.mode === "sample"
      ? { profileId, mode: "sample" }
      : {
          profileId,
          mode: "endpoint",
          endpoint: parsed.data.endpoint,
          model: parsed.data.model,
          authorizationConfirmed: parsed.data.authorizationConfirmed,
        };

  try {
    const response = await fetch(`${agentBaseUrl}/v1/ai-assessments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(agentRequest),
      cache: "no-store",
      signal: AbortSignal.timeout(40_000),
    });
    const payload: unknown = await response.json();
    return Response.json(payload, {
      status: response.status,
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return Response.json(
      { error: "The local assessment agent could not complete the request. Check that it is running." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}

function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;

  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

async function readJson(request: Request): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) {
    throw new Error("A JSON request body is required.");
  }

  const chunks: Uint8Array[] = [];
  let bodySize = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    bodySize += value.byteLength;
    if (bodySize > maxRequestBytes) {
      await reader.cancel();
      throw new Error("Request body exceeds the 8 KiB limit.");
    }
    chunks.push(value);
  }

  const bodyBytes = new Uint8Array(bodySize);
  let offset = 0;
  for (const chunk of chunks) {
    bodyBytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return JSON.parse(new TextDecoder().decode(bodyBytes));
  } catch {
    throw new Error("Request body must be valid JSON.");
  }
}

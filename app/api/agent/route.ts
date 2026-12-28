import { hasApiKey } from "@/lib/ai";
import {
  AGENT_MAX_STEPS,
  APPROVAL_TTL_MS,
  mintApprovalToken,
  proposeNextAction,
  sanitizeTranscript,
  verifyApprovalToken,
} from "@/lib/agent";
import {
  callComposioTool,
  composioConfig,
  composioConfigFor,
  describeComposio,
  listComposioTools,
  validConsumerKeyShape,
  type ComposioConfig,
} from "@/lib/composio";
import { callerKey, take } from "@/lib/ratelimit";
import { credentialFrom, withVisitor } from "@/lib/visitor";

export const runtime = "nodejs";
export const maxDuration = 120;

/**
 * The harness route: propose, approve, execute — as three separate acts.
 *
 *   POST {action:"propose"}  the model proposes one step and executes
 *                            nothing. A tool proposal arrives with a signed
 *                            approval token (see lib/agent.ts).
 *   POST {action:"execute"}  runs the call inside a verified token, and
 *                            only that call. There is no parameters-in,
 *                            execution-out endpoint: a request that arrives
 *                            with its own arguments and no token is refused,
 *                            because the approval must bind to what the
 *                            person was shown, not to what a client sends.
 *
 * Whose Composio account: the deployment's key when one is set, or the
 * visitor's own consumer key brought per request as `x-composio-key` (the
 * BYOK pattern — used for these calls only, never stored or logged). On a
 * public deployment the deployment key means anyone who can reach this
 * route acts on the operator's connected apps, approval clicks included;
 * the rate limits below bound the spending, but the honest default for a
 * public deployment is visitors bringing their own key.
 */

const LIMITS = { goal: 1000, approval: 40_000 } as const;

function scrub(text: string, key: string): string {
  const clean = key.length >= 4 ? text.split(key).join("[redacted]") : text;
  return clean.replace(/\s+/g, " ").slice(0, 300);
}

function rateLimited(request: Request, ownKey: boolean, propose: boolean) {
  const verdict = take(callerKey(request), { limit: ownKey ? (propose ? 60 : 120) : propose ? 10 : 30 });
  if (verdict.ok) return null;
  return Response.json(
    {
      error: `Rate limit reached (${verdict.limit} agent ${propose ? "proposals" : "executions"} per hour for this caller). Try again in ${Math.ceil(verdict.retryAfter / 60)} minutes.`,
    },
    { status: 429, headers: { "Retry-After": String(verdict.retryAfter) } }
  );
}

export async function GET() {
  return Response.json({
    composio: describeComposio(),
    model: hasApiKey() ? "configured" : "demo",
    maxSteps: AGENT_MAX_STEPS,
  });
}

export async function POST(request: Request) {
  let body: {
    action?: unknown;
    goal?: unknown;
    transcript?: unknown;
    step?: unknown;
    approval?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json({ error: "Send JSON with an action field." }, { status: 400 });
  }

  const { credential, error: credentialError } = credentialFrom(request);
  if (credentialError) return Response.json({ error: credentialError }, { status: 400 });

  const visitorKey = (request.headers.get("x-composio-key") ?? "").trim();
  if (visitorKey && !validConsumerKeyShape(visitorKey)) {
    return Response.json(
      { error: "That Composio key looks malformed. A consumer key starts with ck_ and is pasted whole, with no spaces." },
      { status: 400 }
    );
  }
  const config: ComposioConfig | null = visitorKey ? composioConfigFor(visitorKey) : composioConfig();
  if (!config) {
    return Response.json(
      {
        error:
          "No Composio consumer key is available. Set COMPOSIO_CONSUMER_API_KEY on the deployment, or paste your own ck_… key in the Act activity card. Nothing ran.",
        code: "no_composio_key",
      },
      { status: 409 }
    );
  }

  return withVisitor(credential, async () => {
    if (body.action === "propose") return propose(request, body, config, credential !== null);
    if (body.action === "execute") return execute(request, body, config, credential !== null);
    return Response.json({ error: "Unknown action. Send action: \"propose\" or \"execute\"." }, { status: 400 });
  });
}

async function propose(
  request: Request,
  body: { goal?: unknown; transcript?: unknown; step?: unknown },
  config: ComposioConfig,
  ownModelKey: boolean
) {
  const limited = rateLimited(request, ownModelKey, true);
  if (limited) return limited;

  if (!hasApiKey()) {
    return Response.json(
      { error: "No model key is configured, so nothing can plan the steps. Add a deployment key or bring your own in Settings. Nothing ran." },
      { status: 409 }
    );
  }

  const goal = typeof body.goal === "string" ? body.goal.trim() : "";
  if (goal.length < 10) {
    return Response.json({ error: "State the goal as an outcome — “Send the standup summary to #general” — not a topic." }, { status: 400 });
  }
  if (goal.length > LIMITS.goal) {
    return Response.json({ error: `Keep the goal under ${LIMITS.goal} characters.` }, { status: 413 });
  }

  const step = typeof body.step === "number" ? Math.floor(body.step) : 0;
  if (step < 1 || step > AGENT_MAX_STEPS) {
    return Response.json(
      { error: `Step must be between 1 and ${AGENT_MAX_STEPS}. The budget is spent or not started — start a new goal to reset it.` },
      { status: 400 }
    );
  }

  // Schemas come from Composio just now, not from memory: the planner
  // proposes against what the server actually returned this minute.
  const listed = await listComposioTools({ config });
  if (!listed.ok) {
    return Response.json(
      { error: `Composio could not be reached or rejected the key, so no step can be planned: ${scrub(listed.error ?? "unknown error", config.key)}` },
      { status: 502 }
    );
  }

  const transcript = sanitizeTranscript(body.transcript);
  let proposed: Awaited<ReturnType<typeof proposeNextAction>>;
  try {
    proposed = await proposeNextAction({ goal, transcript, tools: listed.tools, step });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return Response.json({ error: scrub(message, config.key) }, { status: 502 });
  }

  const { proposal, model } = proposed;
  const approval =
    proposal.kind === "tool"
      ? {
          token: mintApprovalToken(config.key, { name: proposal.toolName, args: proposal.args }),
          expiresInMs: APPROVAL_TTL_MS,
        }
      : null;

  return Response.json({ proposal, approval, model, step, maxSteps: AGENT_MAX_STEPS });
}

async function execute(
  request: Request,
  body: { approval?: unknown },
  config: ComposioConfig,
  ownModelKey: boolean
) {
  const limited = rateLimited(request, ownModelKey, false);
  if (limited) return limited;

  const token = typeof body.approval === "string" ? body.approval : "";
  if (!token || token.length > LIMITS.approval) {
    return Response.json(
      { error: "Execution needs the approval token issued with the proposal. Nothing runs on arguments sent by the client alone." },
      { status: 400 }
    );
  }

  // The token, not the request, decides what runs — including the key it
  // was minted under. A token from a different key fails verification.
  const call = verifyApprovalToken(config.key, token);
  if (!call) {
    return Response.json(
      { error: "This approval is invalid, tampered with, or expired (approvals last 10 minutes). Propose the step again and approve what you are shown." },
      { status: 401 }
    );
  }

  const executed = await callComposioTool(config, call.name, call.args);
  return Response.json({
    ok: executed.ok,
    tool: executed.tool,
    resultText: executed.resultText,
    isError: executed.isError,
    ...(executed.error ? { error: executed.error } : {}),
    ms: executed.ms,
  });
}

/**
 * Composio Connect: one MCP endpoint in front of 1,500+ apps.
 *
 * https://connect.composio.dev/mcp — a hosted MCP server (streamable HTTP)
 * that gives an agent Gmail, Notion, Slack, GitHub, Linear and the rest
 * through a single connection. It does not expose every app tool directly;
 * it exposes seven meta-tools that discover, connect and execute:
 *
 *   COMPOSIO_SEARCH_TOOLS        find tools for a request, with a plan
 *   COMPOSIO_GET_TOOL_SCHEMAS    full input schemas for discovered tools
 *   COMPOSIO_MULTI_EXECUTE_TOOL  run discovered tools, up to 50 in parallel
 *   COMPOSIO_MANAGE_CONNECTIONS  create/list/rename/remove app connections
 *   COMPOSIO_WAIT_FOR_CONNECTIONS  wait for the user to finish an OAuth flow
 *   COMPOSIO_REMOTE_WORKBENCH    Python sandbox for bulk operations
 *   COMPOSIO_REMOTE_BASH_TOOL    bash sandbox for file processing
 *
 * The first time an app is needed, Composio issues an OAuth link the user
 * approves in a browser; the connection then persists across sessions.
 *
 * ---------------------------------------------------------------------------
 * WHAT THIS IS, AND WHAT IT IS NOT
 * ---------------------------------------------------------------------------
 * This module connects the deployment to that endpoint and proves it can:
 * it holds the endpoint, reads the key, speaks enough MCP to initialize a
 * session and list the tools. `/api/health?check=composio` runs that probe.
 *
 * It can also execute — `callComposioTool` below — and that half is fenced
 * rather than free. Execution is a write into somebody else's account —
 * send this email, change that ticket — and this app's rule is that nothing
 * model-driven writes without a person approving the specific act (the same
 * reason resource deletions need approval in `lib/resources`). So the only
 * caller of `callComposioTool` is the agent route, and it only calls it
 * with a server-signed approval for exactly the arguments being executed
 * (see `lib/agent.ts`). There is no general-purpose "run this tool" path.
 *
 * And nothing Composio returns is treated as evidence for a claim: tool
 * output is data from an app, not a source with a URL behind it. Agent
 * results never enter a claim, a score, or an evidence array.
 *
 * ---------------------------------------------------------------------------
 * THE KEY
 * ---------------------------------------------------------------------------
 * The endpoint authenticates with a *consumer* key (`ck_…`, from the
 * Composio dashboard's AI Clients setup) sent as `x-consumer-api-key`.
 * That is not the platform `COMPOSIO_API_KEY` the SDK uses against
 * backend.composio.dev, and the two are not interchangeable — Composio's
 * own docs say to use this endpoint for consumer connections and not to
 * swap in a backend URL. So:
 *
 *   - `COMPOSIO_CONSUMER_API_KEY` is the variable. Set it, this connector
 *     is configured; unset, it is off and says so.
 *   - `COMPOSIO_API_KEY` is accepted only when it has the consumer `ck_`
 *     prefix, so a platform key pasted into the wrong variable fails as
 *     "not configured" instead of failing mysteriously at Composio.
 *
 * The key is server-side only. It is never returned by an API, never
 * logged, and scrubbed out of any error text before that text is shown.
 *
 * The endpoint itself defaults to https://connect.composio.dev/mcp and
 * `COMPOSIO_MCP_URL` may override it — but only to an https URL on a
 * composio.dev host. An override that could point this server's fetch at
 * an arbitrary host would be an SSRF hole wearing a configuration option,
 * so anything else falls back to the default rather than being honoured.
 */

export const COMPOSIO_MCP_URL_DEFAULT = "https://connect.composio.dev/mcp";
export const COMPOSIO_KEY_HEADER = "x-consumer-api-key";

/** The meta-tools Composio Connect advertises. The probe reports what the
 *  server actually returns; this list exists so docs and tests name them. */
export const COMPOSIO_META_TOOLS = [
  "COMPOSIO_SEARCH_TOOLS",
  "COMPOSIO_GET_TOOL_SCHEMAS",
  "COMPOSIO_MULTI_EXECUTE_TOOL",
  "COMPOSIO_MANAGE_CONNECTIONS",
  "COMPOSIO_WAIT_FOR_CONNECTIONS",
  "COMPOSIO_REMOTE_WORKBENCH",
  "COMPOSIO_REMOTE_BASH_TOOL",
] as const;

const PROTOCOL_VERSION = "2025-03-26";
const TIMEOUT_MS = 15_000;

/** The MCP endpoint, honouring an override only inside composio.dev. */
export function composioEndpoint(): string {
  const raw = (process.env.COMPOSIO_MCP_URL ?? "").trim();
  if (!raw) return COMPOSIO_MCP_URL_DEFAULT;
  try {
    const url = new URL(raw);
    const host = url.hostname.toLowerCase();
    if (url.protocol === "https:" && (host === "composio.dev" || host.endsWith(".composio.dev"))) {
      return url.href.replace(/\/+$/, "");
    }
  } catch {
    // A malformed override is not a reason to fetch a malformed URL.
  }
  return COMPOSIO_MCP_URL_DEFAULT;
}

/** Host only — what a status row can honestly show without a key beside it. */
export function composioHost(): string {
  try {
    return new URL(composioEndpoint()).host;
  } catch {
    return "connect.composio.dev";
  }
}

/** The consumer key, from its own variable or a `ck_`-prefixed generic one. */
export function composioConsumerKey(): string | null {
  const named = (process.env.COMPOSIO_CONSUMER_API_KEY ?? "").trim();
  if (named) return named;
  const generic = (process.env.COMPOSIO_API_KEY ?? "").trim();
  return generic.startsWith("ck_") ? generic : null;
}

export type ComposioConfig = { url: string; host: string; key: string };

/** Configured connector, or null. No key, no connection — never a guess. */
export function composioConfig(): ComposioConfig | null {
  const key = composioConsumerKey();
  if (!key) return null;
  return { url: composioEndpoint(), host: composioHost(), key };
}

export function composioEnabled(): boolean {
  return composioConfig() !== null;
}

/**
 * What `/api/health` reports. Capability only — the key is never part of it,
 * and "configured" means a key is present, not that Composio answered. The
 * live proof is `?check=composio`, below.
 */
export function describeComposio(): { configured: boolean; host: string } {
  return { configured: composioEnabled(), host: composioHost() };
}

/** Shape of a consumer key, checked before one is trusted from a header. */
export function validConsumerKeyShape(key: string): boolean {
  return key.startsWith("ck_") && key.length >= 20 && !/\s/.test(key);
}

/**
 * Config for a specific key — the deployment's, or a visitor's own brought
 * per request (`x-composio-key`). A visitor key is used for that request
 * only, exactly like a BYOK model key: never stored, never logged, never
 * returned. An override that fails the shape check is ignored here; the
 * route turns it into a 400 so a malformed paste is visible, not silent.
 */
export function composioConfigFor(overrideKey?: string | null): ComposioConfig | null {
  const key = (overrideKey ?? "").trim();
  if (key && validConsumerKeyShape(key)) {
    return { url: composioEndpoint(), host: composioHost(), key };
  }
  return composioConfig();
}

// ---------------------------------------------------------------------------
// Calling tools: the harness half
// ---------------------------------------------------------------------------

/**
 * Meta-tools the agent may call. Deliberately four of the seven:
 *
 *   - COMPOSIO_REMOTE_WORKBENCH and COMPOSIO_REMOTE_BASH_TOOL run code in a
 *     Composio sandbox. That is a larger gate than acting in an app — it
 *     executes arbitrary code, not a named app operation — so they stay out
 *     until there is a reason and a second approval for them.
 *   - COMPOSIO_WAIT_FOR_CONNECTIONS blocks waiting for a browser OAuth flow
 *     to finish; a request/response API step is the wrong shape for it. The
 *     flow still works: MANAGE_CONNECTIONS returns the auth link, the person
 *     completes it, and the next proposal re-checks connection status.
 */
export const AGENT_ALLOWED_TOOLS = [
  "COMPOSIO_SEARCH_TOOLS",
  "COMPOSIO_GET_TOOL_SCHEMAS",
  "COMPOSIO_MANAGE_CONNECTIONS",
  "COMPOSIO_MULTI_EXECUTE_TOOL",
] as const;

/**
 * Proposals per goal before the loop stops itself. Lives here, not in
 * lib/agent.ts, because the client screen needs the number and this module
 * is the only Composio file safe to bundle for the browser.
 */
export const AGENT_MAX_STEPS = 12;

export type AgentToolName = (typeof AGENT_ALLOWED_TOOLS)[number];

const MAX_CALL_JSON = 32_000;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Is this an executable call? Checked twice — when the model proposes it and
 * again before execution — because the second check is the one standing
 * between an approval token and Composio, and tokens can outlive prompts.
 * Returns a sentence a person can act on, or null when the call is sound.
 */
export function validateToolCall(name: unknown, args: unknown): string | null {
  if (typeof name !== "string" || !(AGENT_ALLOWED_TOOLS as readonly string[]).includes(name)) {
    return `“${typeof name === "string" ? name : "…"}” is not a tool the agent may call. Allowed: ${AGENT_ALLOWED_TOOLS.join(", ")}.`;
  }
  if (!isPlainObject(args)) return "Tool arguments must be a JSON object.";
  let json: string;
  try {
    json = JSON.stringify(args);
  } catch {
    return "Tool arguments could not be read as JSON.";
  }
  if (json.length > MAX_CALL_JSON) {
    return `Tool arguments are ${json.length.toLocaleString()} characters; the limit is ${MAX_CALL_JSON.toLocaleString()}.`;
  }
  if (name === "COMPOSIO_MULTI_EXECUTE_TOOL") {
    const tools = (args as { tools?: unknown }).tools;
    if (!Array.isArray(tools) || tools.length === 0) {
      return "COMPOSIO_MULTI_EXECUTE_TOOL needs a tools array with at least one {tool_slug, arguments} entry — search first, never guess a slug.";
    }
    if (tools.length > 50) return `COMPOSIO_MULTI_EXECUTE_TOOL takes at most 50 tools per call; this one has ${tools.length}.`;
    for (const entry of tools) {
      if (!isPlainObject(entry)) return "Every entry in tools must be an object with tool_slug and arguments.";
      if (typeof entry.tool_slug !== "string" || !entry.tool_slug.trim()) {
        return "Every entry in tools needs a tool_slug from COMPOSIO_SEARCH_TOOLS results.";
      }
      if (!isPlainObject(entry.arguments)) {
        return `The arguments for ${entry.tool_slug} must be a JSON object matching its schema.`;
      }
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// The MCP handshake: initialize, then tools/list
// ---------------------------------------------------------------------------

export type ComposioTool = { name: string; description?: string; inputSchema?: unknown };

export type ComposioProbe = {
  ok: boolean;
  configured: boolean;
  server?: string;
  protocolVersion?: string;
  tools: ComposioTool[];
  ms: number;
  error?: string;
};

type Fetcher = typeof fetch;
type JsonRpcMessage = {
  jsonrpc?: string;
  id?: number | string;
  result?: {
    protocolVersion?: string;
    serverInfo?: { name?: string };
    tools?: { name?: string; description?: string; inputSchema?: unknown }[];
    content?: { type?: string; text?: string }[];
    structuredContent?: unknown;
    isError?: boolean;
  };
  error?: { message?: string };
};

function scrub(text: string, key: string): string {
  const clean = key.length >= 4 ? text.split(key).join("[redacted]") : text;
  return clean.replace(/\s+/g, " ").slice(0, 240);
}

async function mcpPost(
  config: ComposioConfig,
  body: Record<string, unknown>,
  sessionId: string | null,
  fetcher: Fetcher,
  timeoutMs: number = TIMEOUT_MS
): Promise<{ status: number; sessionId: string | null; message: JsonRpcMessage | null; text: string }> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
    [COMPOSIO_KEY_HEADER]: config.key,
  };
  if (sessionId) headers["Mcp-Session-Id"] = sessionId;

  const response = await fetcher(config.url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await response.text();

  const nextSession = response.headers.get("mcp-session-id") ?? sessionId;
  const wants = typeof body.id === "number" ? body.id : null;
  return {
    status: response.status,
    sessionId: nextSession,
    message: parseRpc(text, response.headers.get("content-type") ?? "", wants),
    text,
  };
}

/**
 * An MCP endpoint may answer plain JSON or an SSE stream of `data:` frames.
 * Either way the reply we want is the JSON-RPC message carrying our id;
 * other frames (notifications) are not answers and are skipped.
 */
export function parseRpc(text: string, contentType: string, wantsId: number | null): JsonRpcMessage | null {
  const candidates: string[] = [];
  if (contentType.includes("text/event-stream") || text.includes("\ndata:")) {
    for (const line of text.split(/\r?\n/)) {
      if (line.startsWith("data:")) candidates.push(line.slice(5).trim());
    }
  } else {
    candidates.push(text.trim());
  }
  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate) as JsonRpcMessage;
      if (wantsId === null || parsed.id === wantsId) return parsed;
    } catch {
      // Not JSON — keep looking; a garbled frame is not an answer either.
    }
  }
  return null;
}

type SessionOpen =
  | { ok: true; sessionId: string | null; server?: string; protocolVersion?: string }
  | { ok: false; error: string };

/** The initialize handshake every Composio conversation starts with. */
async function openSession(config: ComposioConfig, fetcher: Fetcher): Promise<SessionOpen> {
  const init = await mcpPost(
    config,
    {
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: PROTOCOL_VERSION,
        capabilities: {},
        clientInfo: { name: "load-bearing", version: "1.0.0" },
      },
    },
    null,
    fetcher
  );
  if (init.status >= 400) {
    return { ok: false, error: scrub(`Composio MCP returned HTTP ${init.status}: ${init.text || "no body"}`, config.key) };
  }
  if (!init.message?.result) {
    return {
      ok: false,
      error: scrub(init.message?.error?.message ?? "Composio MCP did not return an initialize result", config.key),
    };
  }
  // Stateless servers may not want this; sending it is harmless either way.
  await mcpPost(config, { jsonrpc: "2.0", method: "notifications/initialized" }, init.sessionId, fetcher).catch(
    () => undefined
  );
  return {
    ok: true,
    sessionId: init.sessionId,
    server: init.message.result.serverInfo?.name,
    protocolVersion: init.message.result.protocolVersion,
  };
}

/**
 * List the tools at the other end of the MCP connection.
 *
 * This is the difference between "a key is configured" and "Composio
 * accepted it": the full initialize handshake, then `tools/list`. A key
 * that is present but wrong fails here, visibly, without spending a whole
 * anything to find out. Read-only by construction — listing tools executes
 * nothing.
 */
export async function listComposioTools(
  opts: { fetcher?: Fetcher; config?: ComposioConfig | null } = {}
): Promise<ComposioProbe> {
  const started = Date.now();
  const config = opts.config !== undefined ? opts.config : composioConfig();
  if (!config) {
    return {
      ok: false,
      configured: false,
      tools: [],
      ms: Date.now() - started,
      error: "COMPOSIO_CONSUMER_API_KEY is not set",
    };
  }
  const fetcher = opts.fetcher ?? fetch;

  try {
    const session = await openSession(config, fetcher);
    if (!session.ok) {
      return { ok: false, configured: true, tools: [], ms: Date.now() - started, error: session.error };
    }

    const listed = await mcpPost(config, { jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }, session.sessionId, fetcher);
    if (listed.status >= 400) {
      return {
        ok: false,
        configured: true,
        server: session.server,
        protocolVersion: session.protocolVersion,
        tools: [],
        ms: Date.now() - started,
        error: scrub(`Composio MCP returned HTTP ${listed.status} on tools/list`, config.key),
      };
    }
    if (!listed.message?.result?.tools) {
      return {
        ok: false,
        configured: true,
        server: session.server,
        protocolVersion: session.protocolVersion,
        tools: [],
        ms: Date.now() - started,
        error: scrub(listed.message?.error?.message ?? "Composio MCP did not return a tool list", config.key),
      };
    }

    return {
      ok: true,
      configured: true,
      server: session.server,
      protocolVersion: session.protocolVersion,
      tools: listed.message.result.tools
        .filter((tool) => typeof tool.name === "string" && tool.name.length > 0)
        .map((tool) => ({
          name: tool.name as string,
          ...(tool.description ? { description: tool.description.replace(/\s+/g, " ").slice(0, 200) } : {}),
          ...(tool.inputSchema !== undefined ? { inputSchema: tool.inputSchema } : {}),
        })),
      ms: Date.now() - started,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      ok: false,
      configured: true,
      tools: [],
      ms: Date.now() - started,
      error: scrub(`Could not reach Composio MCP at ${config.host}: ${message}`, config.key),
    };
  }
}

export type ComposioCallResult = {
  ok: boolean;
  configured: boolean;
  server?: string;
  tool: string;
  /** The tool's own reply as text — what the next proposal reasons over. */
  resultText: string;
  isError: boolean;
  ms: number;
  error?: string;
};

const MAX_RESULT_TEXT = 12_000;
const CALL_TIMEOUT_MS = 60_000;

/**
 * Execute one approved meta-tool call.
 *
 * "Approved" is the caller's word to enforce, not this function's — the
 * route only reaches here with a server-signed approval for exactly these
 * arguments (see lib/agent.ts). What this function adds is the second
 * validation pass and honest failure shapes: a tool that ran and failed is
 * `ok: false` with its own text preserved, because the agent's next step
 * needs to see why, not a generic transport error.
 */
export async function callComposioTool(
  config: ComposioConfig,
  name: string,
  args: Record<string, unknown>,
  opts: { fetcher?: Fetcher } = {}
): Promise<ComposioCallResult> {
  const started = Date.now();
  const invalid = validateToolCall(name, args);
  if (invalid) {
    return { ok: false, configured: true, tool: name, resultText: "", isError: true, ms: Date.now() - started, error: invalid };
  }
  const fetcher = opts.fetcher ?? fetch;

  try {
    const session = await openSession(config, fetcher);
    if (!session.ok) {
      return { ok: false, configured: true, tool: name, resultText: "", isError: true, ms: Date.now() - started, error: session.error };
    }

    const called = await mcpPost(
      config,
      { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name, arguments: args } },
      session.sessionId,
      fetcher,
      CALL_TIMEOUT_MS
    );
    if (called.status >= 400) {
      return {
        ok: false,
        configured: true,
        server: session.server,
        tool: name,
        resultText: "",
        isError: true,
        ms: Date.now() - started,
        error: scrub(`Composio MCP returned HTTP ${called.status} on tools/call: ${called.text || "no body"}`, config.key),
      };
    }

    const result = called.message?.result;
    const textParts = (result?.content ?? [])
      .map((part) => (typeof part.text === "string" ? part.text : ""))
      .filter(Boolean);
    let resultText = textParts.join("\n");
    if (!resultText && result?.structuredContent !== undefined) {
      resultText = JSON.stringify(result.structuredContent);
    }
    if (!resultText && called.message?.error?.message) {
      resultText = called.message.error.message;
    }
    if (resultText.length > MAX_RESULT_TEXT) {
      resultText = `${resultText.slice(0, MAX_RESULT_TEXT)}\n…[truncated at ${MAX_RESULT_TEXT.toLocaleString()} characters]`;
    }

    const isError = Boolean(result?.isError || called.message?.error);
    return {
      ok: !isError,
      configured: true,
      server: session.server,
      tool: name,
      resultText: scrub(resultText, config.key),
      isError,
      ms: Date.now() - started,
      ...(called.message?.error?.message
        ? { error: scrub(called.message.error.message, config.key) }
        : {}),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      ok: false,
      configured: true,
      tool: name,
      resultText: "",
      isError: true,
      ms: Date.now() - started,
      error: scrub(`Could not reach Composio MCP at ${config.host}: ${message}`, config.key),
    };
  }
}

import assert from "node:assert/strict";
import { test } from "node:test";
import {
  COMPOSIO_KEY_HEADER,
  COMPOSIO_MCP_URL_DEFAULT,
  composioConfig,
  composioConsumerKey,
  composioEnabled,
  composioEndpoint,
  describeComposio,
  listComposioTools,
  parseRpc,
} from "../lib/composio";
import { markForProvider } from "../components/icons/marks";

/**
 * Composio Connect, pinned:
 *  - off unless a consumer key is set, under its own variable name;
 *  - a platform COMPOSIO_API_KEY does not quietly count as a consumer key;
 *  - the endpoint override cannot point the server's fetch at another host;
 *  - the key travels in x-consumer-api-key and never comes back out;
 *  - the probe is a real MCP handshake (initialize, then tools/list),
 *    over JSON or SSE, and lists nothing when it cannot connect.
 */

const ENV_KEYS = ["COMPOSIO_CONSUMER_API_KEY", "COMPOSIO_API_KEY", "COMPOSIO_MCP_URL"];

function clearComposioEnv() {
  for (const key of ENV_KEYS) delete process.env[key];
}

function jsonResponse(body: unknown, headers: Record<string, string> = {}, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

test("Composio is off without a consumer key, and the endpoint defaults to Connect", () => {
  clearComposioEnv();
  assert.equal(composioEnabled(), false);
  assert.equal(composioConfig(), null);
  assert.equal(composioEndpoint(), COMPOSIO_MCP_URL_DEFAULT);
  assert.deepEqual(describeComposio(), { configured: false, host: "connect.composio.dev" });
});

test("the consumer key turns it on, and describe never carries the key", () => {
  clearComposioEnv();
  process.env.COMPOSIO_CONSUMER_API_KEY = "ck_test_secret_1234567890";
  assert.equal(composioEnabled(), true);
  assert.equal(composioConfig()?.key, "ck_test_secret_1234567890");
  assert.equal(composioConfig()?.url, "https://connect.composio.dev/mcp");
  assert.equal(JSON.stringify(describeComposio()).includes("ck_test"), false, "describe reports capability only");
  clearComposioEnv();
});

test("a platform COMPOSIO_API_KEY is not accepted as a consumer key", () => {
  clearComposioEnv();
  process.env.COMPOSIO_API_KEY = "platform-key-not-a-consumer-key";
  assert.equal(composioConsumerKey(), null, "wrong kind of key reads as not configured, not as a mystery 401");
  assert.equal(composioEnabled(), false);

  process.env.COMPOSIO_API_KEY = "ck_consumer_1234567890";
  assert.equal(composioConsumerKey(), "ck_consumer_1234567890", "a ck_-prefixed key in the generic variable counts");
  clearComposioEnv();
});

test("the endpoint override is confined to https composio.dev hosts", () => {
  clearComposioEnv();
  process.env.COMPOSIO_MCP_URL = "https://connect.composio.dev/mcp";
  assert.equal(composioEndpoint(), "https://connect.composio.dev/mcp");

  process.env.COMPOSIO_MCP_URL = "https://backend.composio.dev/api/v3/mcp/server_1/user_1";
  assert.equal(composioEndpoint(), "https://backend.composio.dev/api/v3/mcp/server_1/user_1");

  // Anything that could aim the fetch elsewhere falls back to the default.
  for (const rogue of [
    "https://example.com/mcp",
    "http://connect.composio.dev/mcp",
    "https://composio.dev.evil.example/mcp",
    "not a url",
  ]) {
    process.env.COMPOSIO_MCP_URL = rogue;
    assert.equal(composioEndpoint(), COMPOSIO_MCP_URL_DEFAULT, rogue);
  }
  clearComposioEnv();
});

test("the probe does initialize then tools/list, with the key in x-consumer-api-key", async () => {
  clearComposioEnv();
  const calls: { url: string; method: string; hasKey: boolean; session: string | null }[] = [];
  const fetcher = (async (url: string | URL | Request, init?: RequestInit) => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(url),
      method: JSON.parse(String(init?.body)).method,
      hasKey: headers.get(COMPOSIO_KEY_HEADER) === "ck_probe_key_1234567890",
      session: headers.get("mcp-session-id"),
    });
    const body = JSON.parse(String(init?.body));
    if (body.method === "initialize") {
      return jsonResponse(
        { jsonrpc: "2.0", id: 1, result: { protocolVersion: "2025-03-26", serverInfo: { name: "composio-connect" } } },
        { "mcp-session-id": "session-42" }
      );
    }
    if (body.method === "tools/list") {
      return jsonResponse({
        jsonrpc: "2.0",
        id: 2,
        result: {
          tools: [
            { name: "COMPOSIO_SEARCH_TOOLS", description: "Search the catalog" },
            { name: "COMPOSIO_MULTI_EXECUTE_TOOL" },
            { name: "" },
          ],
        },
      });
    }
    return jsonResponse({ jsonrpc: "2.0" });
  }) as typeof fetch;

  const probe = await listComposioTools({
    config: { url: "https://connect.composio.dev/mcp", host: "connect.composio.dev", key: "ck_probe_key_1234567890" },
    fetcher,
  });

  assert.equal(probe.ok, true);
  assert.equal(probe.server, "composio-connect");
  assert.deepEqual(
    probe.tools.map((t) => t.name),
    ["COMPOSIO_SEARCH_TOOLS", "COMPOSIO_MULTI_EXECUTE_TOOL"],
    "empty-named tools are dropped, real ones survive"
  );
  assert.deepEqual(
    calls.map((c) => c.method),
    ["initialize", "notifications/initialized", "tools/list"]
  );
  assert.equal(calls.every((c) => c.hasKey && c.url === "https://connect.composio.dev/mcp"), true);
  assert.equal(calls[2].session, "session-42", "the session id from initialize rides on tools/list");
});

test("the probe reads an SSE stream and skips frames that are not the answer", async () => {
  clearComposioEnv();
  const sse = (id: number, result: unknown) =>
    new Response(
      `event: message\ndata: {"jsonrpc":"2.0","method":"notifications/progress","params":{}}\n\ndata: ${JSON.stringify({ jsonrpc: "2.0", id, result })}\n\n`,
      { status: 200, headers: { "content-type": "text/event-stream" } }
    );
  const fetcher = (async (_url: unknown, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body));
    if (body.method === "initialize") return sse(1, { protocolVersion: "2025-03-26", serverInfo: { name: "sse-server" } });
    if (body.method === "tools/list") return sse(2, { tools: [{ name: "COMPOSIO_SEARCH_TOOLS" }] });
    return new Response("", { status: 202 });
  }) as typeof fetch;

  const probe = await listComposioTools({
    config: { url: "https://connect.composio.dev/mcp", host: "connect.composio.dev", key: "ck_probe_key_1234567890" },
    fetcher,
  });
  assert.equal(probe.ok, true);
  assert.equal(probe.server, "sse-server");
  assert.equal(probe.tools[0].name, "COMPOSIO_SEARCH_TOOLS");

  // parseRpc itself: wrong id is not an answer.
  assert.equal(parseRpc('{"jsonrpc":"2.0","id":9,"result":{}}', "application/json", 2), null);
});

test("without a key the probe makes no call at all", async () => {
  clearComposioEnv();
  let called = false;
  const fetcher = (async () => {
    called = true;
    return jsonResponse({});
  }) as typeof fetch;
  const probe = await listComposioTools({ fetcher });
  assert.equal(probe.ok, false);
  assert.equal(probe.configured, false);
  assert.equal(called, false);
});

test("a rejected key fails the probe and the error never carries the key", async () => {
  clearComposioEnv();
  const fetcher = (async () =>
    new Response("unauthorized for ck_bad_key_9876543210", { status: 401 })) as typeof fetch;
  const probe = await listComposioTools({
    config: { url: "https://connect.composio.dev/mcp", host: "connect.composio.dev", key: "ck_bad_key_9876543210" },
    fetcher,
  });
  assert.equal(probe.ok, false);
  assert.match(probe.error ?? "", /401/);
  assert.equal((probe.error ?? "").includes("ck_bad_key_9876543210"), false, "the key is scrubbed from shown errors");
});

test("Composio has no mark in Simple Icons, so it gets the generic plug", () => {
  assert.equal(markForProvider("composio"), "generic");
});

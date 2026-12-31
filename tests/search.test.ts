import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { gatherEvidence } from "../lib/evidence";
import { withVisitor } from "../lib/visitor";
import { POST as askPOST } from "../app/api/ask/route";

/**
 * Provider-native search, wired at the fetch boundary. What matters here is
 * the honesty contract: only URLs the search actually returned may survive
 * as evidence, whatever the model writes in its notes afterwards.
 */

const realFetch = globalThis.fetch;
const ENV_KEYS = [
  "ANTHROPIC_API_KEY",
  "OPENAI_API_KEY",
  "OPENAI_BASE_URL",
  "OPENAI_MODEL",
  "GEMINI_API_KEY",
  "GOOGLE_GENERATIVE_AI_API_KEY",
  "GOOGLE_API_KEY",
  "GEMINI_MODEL",
] as const;
const savedEnv = new Map(ENV_KEYS.map((k) => [k, process.env[k]]));

function setEnv(vars: Record<string, string>) {
  for (const k of ENV_KEYS) delete process.env[k];
  Object.assign(process.env, vars);
}

afterEach(() => {
  globalThis.fetch = realFetch;
  for (const k of ENV_KEYS) {
    const value = savedEnv.get(k);
    if (value === undefined) delete process.env[k];
    else process.env[k] = value;
  }
});

const REAL = {
  ref: "C1",
  title: "Example Pricing",
  url: "https://example.com/pricing",
  snippet: "The pricing page lists a nine dollar monthly plan.",
  supports: "supports",
};
const INVENTED = {
  ref: "C1",
  title: "Invented Stats",
  url: "https://invented.example/stats",
  snippet: "A page nobody retrieved supposedly says so.",
  supports: "supports",
};

test("gemini evidence searches with grounding and drops invented citations", async () => {
  setEnv({ GEMINI_API_KEY: "test-key" });
  let sawGrounding = false;
  let sawSchemaPass = false;

  globalThis.fetch = (async (_url: unknown, init?: { body?: string }) => {
    const body = JSON.parse(init?.body ?? "{}") as Record<string, unknown>;
    if (body.tools) {
      sawGrounding = true;
      assert.deepEqual(body.tools, [{ google_search: {} }]);
      assert.equal((body.generationConfig as Record<string, unknown>).responseJsonSchema, undefined);
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: { parts: [{ text: "Notes: https://example.com/pricing lists $9. Also https://example.com/other." }] },
              finishReason: "STOP",
              groundingMetadata: {
                webSearchQueries: ["example pricing"],
                groundingChunks: [
                  { web: { uri: "https://example.com/pricing", title: "Example Pricing" } },
                  { web: { uri: "https://example.com/other", title: "Other" } },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
    const config = body.generationConfig as Record<string, unknown> | undefined;
    if (config?.responseJsonSchema) {
      sawSchemaPass = true;
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: { parts: [{ text: JSON.stringify({ results: [REAL, INVENTED] }) }] },
              finishReason: "STOP",
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
    throw new Error("unexpected call shape");
  }) as typeof fetch;

  const run = await gatherEvidence([{ ref: "C1", claim: "Pricing is $9 a month" }]);
  assert.equal(sawGrounding, true);
  assert.equal(sawSchemaPass, true);
  assert.equal(run.evidence.length, 1);
  assert.equal(run.evidence[0].url, "https://example.com/pricing");
  assert.equal(run.notes.some((n) => /skipped/i.test(n)), false);
});

test("openai evidence searches via the Responses API and drops invented citations", async () => {
  setEnv({ OPENAI_API_KEY: "sk-test" });
  let sawResponses = false;

  globalThis.fetch = (async (url: unknown, init?: { body?: string }) => {
    const target = String(url);
    const body = JSON.parse(init?.body ?? "{}") as Record<string, unknown>;
    if (target.endsWith("/responses")) {
      sawResponses = true;
      assert.deepEqual(body.tools, [{ type: "web_search" }]);
      return new Response(
        JSON.stringify({
          output: [
            {
              type: "message",
              content: [
                {
                  type: "output_text",
                  text: "Notes: https://example.com/pricing lists $9 a month.",
                  annotations: [
                    { type: "url_citation", url: "https://example.com/pricing", title: "Example Pricing" },
                  ],
                },
              ],
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
    // The structured conversion pass speaks chat-completions with SSE.
    const payload = JSON.stringify({ choices: [{ delta: { content: JSON.stringify({ results: [REAL, INVENTED] }) }, finish_reason: "stop" }] });
    return new Response(`data: ${payload}\n\ndata: [DONE]\n\n`, {
      status: 200,
      headers: { "Content-Type": "text/event-stream" },
    });
  }) as typeof fetch;

  const run = await gatherEvidence([{ ref: "C1", claim: "Pricing is $9 a month" }]);
  assert.equal(sawResponses, true);
  assert.equal(run.evidence.length, 1);
  assert.equal(run.evidence[0].url, "https://example.com/pricing");
});

test("an openai-compatible endpoint still skips honestly and calls nothing", async () => {
  setEnv({});
  let calls = 0;
  globalThis.fetch = (async () => {
    calls += 1;
    throw new Error("must not be called");
  }) as typeof fetch;

  const run = await withVisitor(
    {
      provider: "openai-compatible",
      key: `sk-${"z".repeat(40)}`,
      baseUrl: "https://openrouter.ai/api/v1",
      model: "openai/gpt-5-mini",
    },
    () => gatherEvidence([{ ref: "C1", claim: "Pricing is $9 a month" }])
  );

  assert.equal(calls, 0);
  assert.deepEqual(run.evidence, []);
  assert.match(run.notes[0] ?? "", /no search tool wired up/i);
});

test("ask reports searched=true when grounding actually ran", async () => {
  setEnv({ GEMINI_API_KEY: "test-key" });

  globalThis.fetch = (async (_url: unknown, init?: { body?: string }) => {
    const body = JSON.parse(init?.body ?? "{}") as Record<string, unknown>;
    assert.deepEqual(body.tools, [{ google_search: {} }]);
    return new Response(
      JSON.stringify({
        candidates: [
          {
            content: {
              parts: [{ text: "BASIS: general\nAn agent harness is the loop around a model: propose, approve, execute, observe." }],
            },
            finishReason: "STOP",
            groundingMetadata: {
              webSearchQueries: ["what is an agent harness"],
              groundingChunks: [{ web: { uri: "https://example.org/harness", title: "Harness guide" } }],
            },
          },
        ],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  }) as typeof fetch;

  const response = await askPOST(
    new Request("http://localhost/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: "what is an agent harness" }),
    })
  );
  const data = (await response.json()) as { answer?: string; basis?: string; searched?: boolean; mode?: string };
  assert.equal(response.status, 200);
  assert.equal(data.mode, "live");
  assert.equal(data.basis, "general");
  assert.equal(data.searched, true);
  assert.match(data.answer ?? "", /agent harness/i);
});

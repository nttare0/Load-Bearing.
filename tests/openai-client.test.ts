import { test } from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";
import { generate, generateStructured } from "../lib/openai";

/**
 * The OpenAI-compatible client against a stubbed `fetch`: what it sends, how
 * it assembles streamed replies, and how it recovers when an endpoint refuses
 * strict json_schema or does not carry the model it was asked for. No network
 * is touched — the stub is installed per test and restored after.
 */

const realFetch = globalThis.fetch;
const Verdict = z.object({ verdict: z.enum(["ok", "not-ok"]), word: z.string() });

type SeenCall = { url: string; headers: Record<string, string>; body: Record<string, unknown> };

function stubFetch(handler: (call: SeenCall, n: number) => Response) {
  const calls: SeenCall[] = [];
  globalThis.fetch = (async (url: unknown, init?: { headers?: Record<string, string>; body?: string }) => {
    const call: SeenCall = {
      url: String(url),
      headers: init?.headers ?? {},
      body: JSON.parse(init?.body ?? "{}") as Record<string, unknown>,
    };
    calls.push(call);
    return handler(call, calls.length);
  }) as typeof fetch;
  return calls;
}

function sse(chunks: { content: string; finish?: string | null }[]): Response {
  const lines = chunks
    .map((c) => `data: ${JSON.stringify({ choices: [{ delta: { content: c.content }, finish_reason: c.finish ?? null }] })}\n\n`)
    .join("");
  return new Response(`${lines}data: [DONE]\n\n`, {
    status: 200,
    headers: { "content-type": "text/event-stream" },
  });
}

function jsonError(status: number, message: string, code: string | null = null): Response {
  return new Response(JSON.stringify({ error: { message, code } }), {
    status,
    headers: { "content-type": "application/json" },
  });
}

test("a streamed reply is assembled and the bearer key is sent", async (t) => {
  process.env.OPENAI_API_KEY = "sk-test-key";
  t.after(() => {
    globalThis.fetch = realFetch;
    delete process.env.OPENAI_API_KEY;
  });
  const calls = stubFetch(() =>
    sse([
      { content: "Hel" },
      { content: "lo", finish: "stop" },
    ])
  );

  const result = await generate({ user: "hi" });
  assert.equal(result.text, "Hello");
  assert.equal(result.model, "gpt-5-mini");
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /\/chat\/completions$/);
  assert.equal(calls[0].headers.Authorization, "Bearer sk-test-key");
  // Reasoning models take max_completion_tokens, not max_tokens.
  assert.equal(calls[0].body.max_completion_tokens, 4096);
  assert.equal(calls[0].body.max_tokens, undefined);
});

test("structured calls ask for strict json_schema and validate locally", async (t) => {
  process.env.OPENAI_API_KEY = "sk-test-key";
  t.after(() => {
    globalThis.fetch = realFetch;
    delete process.env.OPENAI_API_KEY;
  });
  const calls = stubFetch((call) => {
    const format = call.body.response_format as { type?: string } | undefined;
    assert.equal(format?.type, "json_schema");
    return sse([{ content: '{"verdict":"ok","word":"ok"}', finish: "stop" }]);
  });

  const result = await generateStructured(Verdict, { user: "answer", temperature: 0.2 });
  assert.deepEqual(result.data, { verdict: "ok", word: "ok" });
  assert.equal(calls.length, 1);
});

test("an endpoint that refuses strict json_schema gets a plain-JSON retry", async (t) => {
  process.env.OPENAI_API_KEY = "sk-test-key";
  t.after(() => {
    globalThis.fetch = realFetch;
    delete process.env.OPENAI_API_KEY;
  });
  const calls = stubFetch((call) => {
    if (call.body.response_format) {
      return jsonError(400, "response_format json_schema is not supported on this endpoint");
    }
    return sse([{ content: '{"verdict":"ok","word":"ok"}', finish: "stop" }]);
  });

  const result = await generateStructured(Verdict, { user: "answer" });
  assert.deepEqual(result.data, { verdict: "ok", word: "ok" });
  assert.equal(calls.length, 2);
  assert.equal(calls[1].body.response_format, undefined);
  const messages = calls[1].body.messages as { content: string }[];
  assert.match(messages[messages.length - 1].content, /only a JSON object/i);
});

test("a missing model steps down to the default and says so", async (t) => {
  process.env.OPENAI_API_KEY = "sk-test-key";
  process.env.OPENAI_MODEL = "gone-model";
  t.after(() => {
    globalThis.fetch = realFetch;
    delete process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_MODEL;
  });
  const calls = stubFetch((call, n) => {
    if (n === 1) return jsonError(404, "model not found", "model_not_found");
    assert.equal(call.body.model, "gpt-5-mini");
    return sse([{ content: '{"verdict":"not-ok","word":"x"}', finish: "stop" }]);
  });

  const result = await generateStructured(Verdict, { user: "answer" });
  assert.equal(result.model, "gpt-5-mini");
  assert.equal(result.substitution?.asked, "gone-model");
  assert.equal(result.substitution?.answered, "gpt-5-mini");
  assert.deepEqual(result.data, { verdict: "not-ok", word: "x" });
  assert.equal(calls.length, 2);
});

test("a rejected key surfaces the provider's own words", async (t) => {
  process.env.OPENAI_API_KEY = "sk-test-key";
  t.after(() => {
    globalThis.fetch = realFetch;
    delete process.env.OPENAI_API_KEY;
  });
  stubFetch(() => jsonError(401, "Incorrect API key provided"));

  await assert.rejects(() => generate({ user: "hi" }), /401.*Incorrect API key/i);
});

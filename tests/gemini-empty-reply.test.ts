import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { generate } from "../lib/gemini";

/**
 * A reply with no error and no text used to come back as "" with no retry.
 * These tests pin the new behaviour: retry the same model, then fall through
 * the list, and throw a readable error when every model is silent.
 */

const realFetch = globalThis.fetch;
const realKey = process.env.GEMINI_API_KEY;

afterEach(() => {
  globalThis.fetch = realFetch;
  if (realKey === undefined) delete process.env.GEMINI_API_KEY;
  else process.env.GEMINI_API_KEY = realKey;
  delete process.env.GEMINI_MODEL;
});

const reply = (text: string) => () =>
  new Response(
    JSON.stringify({ candidates: [{ content: { parts: [{ text }] }, finishReason: "STOP" }] }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
const empty = () =>
  new Response(JSON.stringify({ candidates: [{ content: { parts: [] }, finishReason: "STOP" }] }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

function scripted(replies: (() => Response)[]) {
  const models: string[] = [];
  globalThis.fetch = (async (url: string | URL) => {
    const match = String(url).match(/models\/([^:]+):/);
    models.push(decodeURIComponent(match?.[1] ?? ""));
    const next = replies.shift();
    if (!next) throw new Error("no scripted reply left");
    return next();
  }) as typeof fetch;
  return models;
}

test("an empty reply is retried on the same model and then answered", async () => {
  process.env.GEMINI_API_KEY = "test-key";
  process.env.GEMINI_MODEL = "gemini-3.8-flash";
  const models = scripted([empty, reply("hello")]);
  const result = await generate({ user: "hi" });
  assert.equal(result.text, "hello");
  assert.deepEqual(models, ["gemini-3.8-flash", "gemini-3.8-flash"]);
});

test("an empty reply falls through to the next model", async () => {
  process.env.GEMINI_API_KEY = "test-key";
  process.env.GEMINI_MODEL = "gemini-3.8-flash";
  const models = scripted([empty, empty, reply("from the next model")]);
  const result = await generate({ user: "hi" });
  assert.equal(result.text, "from the next model");
  assert.equal(result.model, "gemini-3.6-flash");
  assert.equal(result.substitution?.asked, "gemini-3.8-flash");
  assert.equal(models.length, 3);
});

test("when every model is silent, the caller gets a readable error, not an empty string", async () => {
  process.env.GEMINI_API_KEY = "test-key";
  process.env.GEMINI_MODEL = "gemini-3.8-flash";
  scripted([empty, empty, empty, empty, empty]);
  await assert.rejects(generate({ user: "hi" }), /empty reply from every model/);
});

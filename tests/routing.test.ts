import { test } from "node:test";
import assert from "node:assert/strict";
import { POST as intentPOST } from "../app/api/intent/route";
import { POST as askPOST } from "../app/api/ask/route";

/**
 * The send path, at the route boundary: a greeting must come back as a
 * question without any model being consulted, an instruction aimed at
 * another app as a chat question, and — with no key configured anywhere — "hi" must get a
 * greeting back from the ask route's demo answer, not a lecture about
 * reports. These are the exact messages from the bug report.
 */

function intentRequest(text: string): Request {
  return new Request("http://localhost/api/intent", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
}

test("a greeting is classified as a question by the shortcut, no model needed", async () => {
  const response = await intentPOST(intentRequest("hy"));
  const data = (await response.json()) as { intent?: string; fallback?: boolean };
  assert.equal(response.status, 200);
  assert.equal(data.intent, "question");
  // Decided deterministically, not guessed: no fallback toast for this.
  assert.notEqual(data.fallback, true);
});

test("a bare topic phrase is a question, not a plan to reject", async () => {
  const response = await intentPOST(intentRequest("building an agent harness"));
  const data = (await response.json()) as { intent?: string };
  assert.equal(data.intent, "question");
});

test("a bare follow-up like \"check again\" is a question", async () => {
  const response = await intentPOST(intentRequest("check again"));
  const data = (await response.json()) as { intent?: string };
  assert.equal(data.intent, "question");
});

test("an instruction aimed at another app is answered as chat, never executed", async () => {
  // There is no act destination any more: the chat answers in words (a
  // draft, a breakdown) and nothing runs anywhere.
  const response = await intentPOST(intentRequest("Send the standup summary to #general"));
  const data = (await response.json()) as { intent?: string };
  assert.equal(data.intent, "question");
});

test("demo ask answers a greeting with a greeting", async (t) => {
  // Force the demo path: no deployment key in any of its spellings.
  const keys = ["ANTHROPIC_API_KEY", "OPENAI_API_KEY", "GEMINI_API_KEY", "GOOGLE_GENERATIVE_AI_API_KEY", "GOOGLE_API_KEY"] as const;
  const saved = new Map(keys.map((k) => [k, process.env[k]]));
  for (const k of keys) delete process.env[k];
  t.after(() => {
    for (const k of keys) {
      const value = saved.get(k);
      if (value === undefined) delete process.env[k];
      else process.env[k] = value;
    }
  });

  const response = await askPOST(
    new Request("http://localhost/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: "hy" }),
    })
  );
  const data = (await response.json()) as { answer?: string; mode?: string };
  assert.equal(response.status, 200);
  assert.equal(data.mode, "demo");
  assert.match(data.answer ?? "", /^Hi!/);
});

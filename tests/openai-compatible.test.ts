import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { z } from "zod";

/**
 * A local stand-in for an OpenAI-compatible service such as NVIDIA NIM. It
 * rejects models it does not serve, rejects strict json_schema, and streams
 * plain replies otherwise. The real request code runs against it unchanged.
 */
const requests: { model: string; schema: boolean }[] = [];
const served = "nvidia/nemotron-3.5-lightning-30b-a3b";

const server = http.createServer((req, res) => {
  let raw = "";
  req.on("data", (chunk) => (raw += chunk));
  req.on("end", () => {
    const body = JSON.parse(raw || "{}") as { model: string; response_format?: unknown };
    requests.push({ model: body.model, schema: Boolean(body.response_format) });
    if (body.model !== served) {
      res.writeHead(404, { "content-type": "application/json" });
      return res.end(JSON.stringify({ error: { message: `The model '${body.model}' does not exist`, code: "model_not_found" } }));
    }
    if (body.response_format) {
      res.writeHead(400, { "content-type": "application/json" });
      return res.end(JSON.stringify({ error: { message: "response_format json_schema is not supported", code: null } }));
    }
    res.writeHead(200, { "content-type": "text/event-stream" });
    res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: '{"ok": true, "n": 3}' } }] })}\n\n`);
    res.write(`data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: "stop" }] })}\n\n`);
    res.write("data: [DONE]\n\n");
    res.end();
  });
});

test("an OpenAI-compatible endpoint gets plain calls, schema fallback, and its own model name only", async () => {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const port = (server.address() as { port: number }).port;
  process.env.OPENAI_API_KEY = "nvapi-" + "t".repeat(40);
  process.env.OPENAI_BASE_URL = `http://127.0.0.1:${port}/v1`;
  process.env.OPENAI_MODEL = served;
  const { generate, generateStructured } = await import("../lib/openai");
  try {
    const plain = await generate({ system: "Say OK", turns: [{ role: "user", content: "Say OK." }], maxTokens: 64 });
    assert.equal(plain.model, served);
    assert.match(plain.text, /"ok"/);

    requests.length = 0;
    const structured = await generateStructured(z.object({ ok: z.boolean(), n: z.number() }), {
      system: "Return JSON",
      user: "Give ok and n",
      maxTokens: 64,
    });
    assert.deepEqual(structured.data, { ok: true, n: 3 });
    assert.equal(requests.length, 2, "strict schema rejected, then plain JSON succeeds");

    requests.length = 0;
    process.env.OPENAI_MODEL = "meta/not-a-real-model";
    await assert.rejects(
      generate({ system: "x", turns: [{ role: "user", content: "x" }], maxTokens: 16 }),
      /meta\/not-a-real-model/
    );
    assert.ok(requests.every((r) => r.model === "meta/not-a-real-model"), "never retried with an OpenAI-only name");
  } finally {
    server.close();
  }
});

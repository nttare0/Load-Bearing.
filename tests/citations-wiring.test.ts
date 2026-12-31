import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { anthropicSearchSources } from "../lib/ai";
import { POST as askPOST } from "../app/api/ask/route";
import { readFiles, type PendingAttachment } from "../lib/read-files";

/**
 * The Kokonut cards, wired to real flows instead of demos.
 *
 * Citations: an answer's sources are exactly the pages the provider's
 * search returned — read off grounding metadata / citation annotations /
 * tool-result blocks, never off what the model types. The ask route
 * passes them through untouched.
 *
 * Attachments: the pending state during a send is the real upload —
 * XMLHttpRequest progress events, then a reading phase once every byte
 * has been sent — driven here by a fake XHR speaking the same events.
 */

const realFetch = globalThis.fetch;
const realXHR = (globalThis as { XMLHttpRequest?: unknown }).XMLHttpRequest;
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
  (globalThis as { XMLHttpRequest?: unknown }).XMLHttpRequest = realXHR;
  for (const k of ENV_KEYS) {
    const value = savedEnv.get(k);
    if (value === undefined) delete process.env[k];
    else process.env[k] = value;
  }
});

test("anthropic sources are read off tool results, deduplicated, nothing else", () => {
  const sources = anthropicSearchSources([
    { type: "text", content: "prose mentioning https://invented.example/x" },
    {
      type: "web_search_tool_result",
      content: [
        { type: "web_search_result", url: "https://example.com/a", title: "A" },
        { type: "web_search_result", url: "https://example.com/a", title: "A again" },
        { type: "web_search_result", url: "https://example.com/b" },
        { type: "web_search_tool_result_error", url: "https://example.com/no" },
      ],
    },
    { type: "web_search_tool_result", content: { error: "unavailable" } },
  ]);
  assert.deepEqual(sources, [
    { url: "https://example.com/a", title: "A" },
    { url: "https://example.com/b", title: "https://example.com/b" },
  ]);
});

test("the ask route returns the sources search actually returned", async () => {
  setEnv({ GEMINI_API_KEY: "test-key" });
  globalThis.fetch = (async (_url: unknown, init?: { body?: string }) => {
    const body = JSON.parse(init?.body ?? "{}") as Record<string, unknown>;
    if (body.tools) {
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: "BASIS: general\nPlans start at nine dollars a month.",
                  },
                ],
              },
              finishReason: "STOP",
              groundingMetadata: {
                webSearchQueries: ["example pricing"],
                groundingChunks: [
                  { web: { uri: "https://example.com/pricing", title: "Example Pricing" } },
                  { web: { uri: "https://example.com/pricing", title: "Example Pricing" } },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
    throw new Error("unexpected call shape");
  }) as typeof fetch;

  const response = await askPOST(
    new Request("http://test/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: "What does the example plan cost?" }),
    })
  );
  assert.equal(response.status, 200);
  const data = (await response.json()) as {
    answer?: string;
    searched?: boolean;
    sources?: { url: string; title: string }[];
  };
  assert.match(data.answer ?? "", /nine dollars/);
  assert.equal(data.searched, true);
  // Deduplicated by the grounding reader; the answer carries no invented URLs.
  assert.deepEqual(data.sources, [
    { url: "https://example.com/pricing", title: "Example Pricing" },
  ]);
});

/**
 * A scripted XHR: reports 50% then 100% uploaded, then answers by file
 * name. `hang.pdf` never answers, the way a stalled connection does not;
 * `abort()` fires `onabort` and silences any queued answer, like the real
 * thing. Every send is recorded so tests can prove nothing was sent.
 */
class FakeXHR {
  static sent: string[] = [];
  static aborts = 0;

  upload: {
    onprogress: ((e: { lengthComputable: boolean; loaded: number; total: number }) => void) | null;
  } = { onprogress: null };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onabort: (() => void) | null = null;
  ontimeout: (() => void) | null = null;
  timeout = 0;
  responseText = "";
  private dead = false;

  open(): void {}
  abort(): void {
    FakeXHR.aborts += 1;
    this.dead = true;
    this.onabort?.();
  }
  send(body: FormData): void {
    const file = body.get("file") as File;
    FakeXHR.sent.push(file.name);
    if (file.name === "hang.pdf") return;
    queueMicrotask(() => {
      if (this.dead) return;
      this.upload.onprogress?.({ lengthComputable: true, loaded: 50, total: 100 });
      this.upload.onprogress?.({ lengthComputable: true, loaded: 100, total: 100 });
      this.responseText =
        file.name === "ok.pdf"
          ? JSON.stringify({ text: "hello from the file", pages: 3 })
          : JSON.stringify({ error: "no selectable text" });
      this.onload?.();
    });
  }
}

test("readFiles reports real upload share, then reading, then clears", async () => {
  (globalThis as { XMLHttpRequest?: unknown }).XMLHttpRequest = FakeXHR;
  const seen: PendingAttachment[][] = [];
  const result = await readFiles(
    [new File(["x"], "ok.pdf"), new File(["y"], "bad.pdf")],
    (pending) => seen.push(pending)
  );

  assert.deepEqual(result.texts, ["hello from the file"]);
  assert.deepEqual(result.attached, [{ name: "ok.pdf", size: 1, pages: 3 }]);
  assert.deepEqual(result.failed, [{ name: "bad.pdf", reason: "no selectable text" }]);

  const firstFileStates = seen
    .map((snap) => snap.find((p) => p.name === "ok.pdf"))
    .filter((p): p is PendingAttachment => Boolean(p));
  assert.ok(
    firstFileStates.some((p) => p.phase === "uploading" && p.share === 0.5),
    "half-uploaded state reported"
  );
  assert.ok(
    firstFileStates.some((p) => p.phase === "reading" && p.share === 1),
    "reading state once every byte is sent"
  );
  assert.deepEqual(seen[seen.length - 1], [], "pending clears when the read settles");
});

test("readFiles with an already-aborted signal sends nothing", async () => {
  (globalThis as { XMLHttpRequest?: unknown }).XMLHttpRequest = FakeXHR;
  FakeXHR.sent = [];
  const seen: PendingAttachment[][] = [];
  const result = await readFiles(
    [new File(["x"], "ok.pdf")],
    (pending) => seen.push(pending),
    AbortSignal.abort()
  );
  assert.equal(result.aborted, true);
  assert.deepEqual(result.texts, []);
  assert.deepEqual(result.attached, []);
  assert.deepEqual(result.failed, []);
  assert.deepEqual(FakeXHR.sent, [], "no upload was started");
  assert.deepEqual(seen[seen.length - 1], [], "pending clears");
});

test("stopping mid-upload cancels the XHR instead of sending afterwards", async () => {
  (globalThis as { XMLHttpRequest?: unknown }).XMLHttpRequest = FakeXHR;
  FakeXHR.sent = [];
  FakeXHR.aborts = 0;
  const seen: PendingAttachment[][] = [];
  const controller = new AbortController();
  const reading = readFiles(
    [new File(["x"], "hang.pdf")],
    (pending) => seen.push(pending),
    controller.signal
  );
  controller.abort();
  const result = await reading;
  assert.equal(result.aborted, true);
  assert.deepEqual(result.failed, [], "a stop is not an unreadable file");
  assert.deepEqual(FakeXHR.sent, ["hang.pdf"]);
  assert.equal(FakeXHR.aborts, 1, "the in-flight upload was cancelled");
  assert.deepEqual(seen[seen.length - 1], [], "pending clears on stop");
});

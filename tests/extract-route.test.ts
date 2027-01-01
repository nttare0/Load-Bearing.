import { test } from "node:test";
import assert from "node:assert/strict";
import { POST } from "../app/api/extract/route";

async function postFile(
  name: string,
  data: Buffer
): Promise<{ status: number; body: { text?: string; error?: string } }> {
  const form = new FormData();
  form.append("file", new File([new Uint8Array(data)], name));
  const res = await POST(
    new Request("http://localhost/api/extract", { method: "POST", body: form })
  );
  return { status: res.status, body: (await res.json()) as { text?: string; error?: string } };
}

test("a plain text file reads as text", async () => {
  const res = await postFile("notes.txt", Buffer.from("hello plan world", "utf8"));
  assert.equal(res.status, 200);
  assert.equal(res.body.text, "hello plan world");
});

test("an empty text file is refused with a reason", async () => {
  const res = await postFile("empty.txt", Buffer.from("  \n ", "utf8"));
  assert.equal(res.status, 422);
  assert.match(res.body.error ?? "", /empty/);
});

test("an image upload is refused as an image, not served as soup", async () => {
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.alloc(64, 7),
  ]);
  const res = await postFile("screenshot.png", png);
  assert.equal(res.status, 422);
  assert.match(res.body.error ?? "", /Images can't be read/);
});

test("binary bytes are refused instead of being decoded as text", async () => {
  const res = await postFile("blob.bin", Buffer.from([0x00, 0x01, 0x02, 0x41, 0x00, 0x42]));
  assert.equal(res.status, 422);
  assert.match(res.body.error ?? "", /doesn't look like text/);
});

test("a text file misnamed .pdf reads as text rather than 'no selectable text'", async () => {
  const res = await postFile("plan.pdf", Buffer.from("just a text plan", "utf8"));
  assert.equal(res.status, 200);
  assert.equal(res.body.text, "just a text plan");
});

test("Latin-1 text decodes as Latin-1, not replacement characters", async () => {
  const res = await postFile("café.txt", Buffer.from([0x63, 0x61, 0x66, 0xe9]));
  assert.equal(res.status, 200);
  assert.equal(res.body.text, "café");
});

test("an oversized text file is refused at the size limit", async () => {
  const res = await postFile("big.txt", Buffer.alloc(2_000_001, 0x61));
  assert.equal(res.status, 413);
});

test("text longer than the cap is cut and flagged as truncated", async () => {
  const form = new FormData();
  form.append("file", new File([new Uint8Array(Buffer.from("a".repeat(30_000), "utf8"))], "long.txt"));
  const res = await POST(new Request("http://localhost/api/extract", { method: "POST", body: form }));
  const body = (await res.json()) as { text?: string; truncated?: boolean };
  assert.equal(res.status, 200);
  assert.equal(body.text?.length, 24_000);
  assert.equal(body.truncated, true);
});

test("short text is not flagged as truncated", async () => {
  const form = new FormData();
  form.append("file", new File([new Uint8Array(Buffer.from("short", "utf8"))], "short.txt"));
  const res = await POST(new Request("http://localhost/api/extract", { method: "POST", body: form }));
  const body = (await res.json()) as { truncated?: boolean };
  assert.equal(body.truncated, false);
});

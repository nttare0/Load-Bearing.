import { test } from "node:test";
import assert from "node:assert/strict";
import { pdfPageCount } from "../lib/extract";

test("pdfPageCount reads the root /Count of the page tree", () => {
  const pdf = Buffer.from(
    "%PDF-1.4\n1 0 obj << /Type /Pages /Kids [2 0 R 3 0 R] /Count 7 >> endobj\n" +
      "2 0 obj << /Type /Page /Parent 1 0 R >> endobj\n" +
      "3 0 obj << /Type /Page /Parent 1 0 R >> endobj\n%%EOF",
    "latin1",
  );
  assert.equal(pdfPageCount(pdf), 7);
});

test("pdfPageCount counts leaf pages when no /Count is present", () => {
  const pdf = Buffer.from(
    "1 0 obj << /Type /Pages /Kids [2 0 R 3 0 R 4 0 R] >> endobj\n" +
      "2 0 obj << /Type /Page >> endobj\n3 0 obj << /Type /Page >> endobj\n4 0 obj << /Type /Page >> endobj",
    "latin1",
  );
  assert.equal(pdfPageCount(pdf), 3);
});

test("pdfPageCount does not count /Pages nodes as leaf pages", () => {
  const pdf = Buffer.from("1 0 obj << /Type /Pages /Kids [] >> endobj 2 0 obj << /Type /Page >> endobj", "latin1");
  assert.equal(pdfPageCount(pdf), 1);
});

test("pdfPageCount returns null when the bytes show no pages", () => {
  assert.equal(pdfPageCount(Buffer.from("not a pdf at all", "latin1")), null);
});

test("pdfPageCount reads /Count from inside a compressed object stream", async () => {
  const { deflateSync } = await import("node:zlib");
  const header = "1 0 ";
  const inner = "<< /Type /Pages /Kids [2 0 R] /Count 5 >>";
  const packed = deflateSync(Buffer.from(header + inner, "latin1"));
  const pdf = Buffer.concat([
    Buffer.from("%PDF-1.5\n1 0 obj << /Type /Catalog /Pages 3 0 R >> endobj\n", "latin1"),
    Buffer.from(
      `3 0 obj << /Type /ObjStm /N 1 /First ${header.length} /Length ${packed.length} /Filter /FlateDecode >>\nstream\n`,
      "latin1"
    ),
    packed,
    Buffer.from("\nendstream endobj\n%%EOF\n", "latin1"),
  ]);
  assert.equal(pdfPageCount(pdf), 5);
});

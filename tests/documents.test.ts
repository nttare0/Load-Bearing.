import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_DOCUMENTS, isPdfFile, parseChatDocuments } from "../lib/documents";

/** PDFs sent to the model as files: what the server accepts. Run with `npm test`. */

test("a PDF is recognised by its type or its name", () => {
  assert.equal(isPdfFile({ type: "application/pdf", name: "plan" }), true);
  assert.equal(isPdfFile({ type: "", name: "Plan.PDF" }), true);
  assert.equal(isPdfFile({ type: "image/png", name: "plan.png" }), false);
});

test("one or two PDFs with valid base64 are accepted; none is an empty list", () => {
  const doc = { name: "plan.pdf", data: "JVBERi0xLjQ=" };
  assert.deepEqual(parseChatDocuments([doc]), [doc]);
  assert.deepEqual(parseChatDocuments(undefined), []);
});

test("too many PDFs, or data that is not base64, is refused", () => {
  const doc = { name: "a.pdf", data: "JVBERi0=" };
  assert.equal(parseChatDocuments(Array.from({ length: MAX_DOCUMENTS + 1 }, () => doc)), null);
  assert.equal(parseChatDocuments([{ name: "a.pdf", data: "not base64!" }]), null);
  assert.equal(parseChatDocuments("x"), null);
});

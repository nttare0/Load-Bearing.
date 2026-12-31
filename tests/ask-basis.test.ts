import { test } from "node:test";
import assert from "node:assert/strict";
import { splitBasis } from "../lib/ask-basis";

test("a workspace line is read and removed from the answer", () => {
  const out = splitBasis("BASIS: workspace\nC3 is untested and carries the most weight.");
  assert.deepEqual(out, { text: "C3 is untested and carries the most weight.", basis: "workspace" });
});

test("a general line is read and removed from the answer", () => {
  const out = splitBasis("BASIS: general\nThird World was a Cold War term.");
  assert.deepEqual(out, { text: "Third World was a Cold War term.", basis: "general" });
});

test("a missing line counts as general, never as workspace", () => {
  assert.deepEqual(splitBasis("  Just an answer.  "), { text: "Just an answer.", basis: "general" });
});

test("the line is matched case-insensitively", () => {
  assert.equal(splitBasis("basis: WORKSPACE\nok").basis, "workspace");
});

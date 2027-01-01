import { test } from "node:test";
import assert from "node:assert/strict";
import { branchWorkspace, promoteBranch, createWorkspace, type Message, type Workspace } from "@/lib/workspace";

const msg = (id: string, at: string, extra: Partial<Message> = {}): Message => ({
  id,
  role: "user",
  text: id,
  at,
  ...extra,
});

function chat(): Workspace {
  const base = createWorkspace("Plan A");
  return {
    ...base,
    messages: [
      msg("m1", "2026-12-01T10:00:00.000Z"),
      msg("m2", "2026-12-01T10:01:00.000Z", { role: "assistant", analysisId: "r1", kind: "report" }),
      msg("m3", "2026-12-01T10:02:00.000Z"),
      msg("m4", "2026-12-01T10:03:00.000Z", { role: "assistant", analysisId: "r2", kind: "report" }),
    ],
    plans: [
      { id: "r1", text: "first", at: "2026-12-01T10:00:30.000Z", title: "First" },
      { id: "r2", text: "second", at: "2026-12-01T10:03:30.000Z", title: "Second" },
    ],
  };
}

test("a branch keeps messages up to the chosen one and no further", () => {
  const parent = chat();
  const b = branchWorkspace(parent, "m2", { id: "b1", name: "Plan A · branch 1", now: "2026-12-02T00:00:00.000Z" });
  assert.ok(b);
  assert.deepEqual(b.messages.map((m) => m.id), ["m1", "m2"]);
  assert.equal(b.parentId, parent.id);
  assert.equal(b.name, "Plan A · branch 1");
});

test("a branch taken from a branch still points at the main chat", () => {
  const first = branchWorkspace(chat(), "m1", { id: "b1", name: "b1", now: "2026-12-02T00:00:00.000Z" })!;
  const second = branchWorkspace(first, "m1", { id: "b2", name: "b2", now: "2026-12-02T00:00:00.000Z" })!;
  assert.equal(second.parentId, first.parentId);
});

test("a branch copies plans only up to its cut-off, and keeps the reports it needs", () => {
  const b = branchWorkspace(chat(), "m2", { id: "b1", name: "b", now: "2026-12-02T00:00:00.000Z" })!;
  assert.deepEqual(b.plans.map((p) => p.id), ["r1"]);
});

test("a branch is a copy, not a shared object", () => {
  const parent = chat();
  const b = branchWorkspace(parent, "m4", { id: "b1", name: "b", now: "2026-12-02T00:00:00.000Z" })!;
  b.messages[0].text = "changed";
  assert.equal(parent.messages[0].text, "m1");
});

test("an unknown message gives no branch", () => {
  assert.equal(branchWorkspace(chat(), "nope", { id: "b", name: "b", now: "x" }), null);
});

test("promoting a branch makes it the main chat and archives the rest under it", () => {
  const parent = chat();
  const b1 = branchWorkspace(parent, "m2", { id: "b1", name: "b1", now: "2026-12-02T00:00:00.000Z" })!;
  const b2 = branchWorkspace(parent, "m4", { id: "b2", name: "b2", now: "2026-12-02T00:00:00.000Z" })!;
  const now = "2026-12-03T00:00:00.000Z";
  const out = promoteBranch([parent, b1, b2], "b2", now);
  const byId = Object.fromEntries(out.map((w) => [w.id, w]));

  assert.equal(byId.b2.parentId, undefined);
  assert.equal(byId.b2.name, parent.name);
  assert.equal(byId.b2.archivedAt, undefined);
  assert.equal(byId[parent.id].archivedAt, now);
  assert.equal(byId[parent.id].parentId, "b2");
  assert.equal(byId.b1.archivedAt, now);
  assert.equal(byId.b1.parentId, "b2");
});

test("promoting something that is not a branch changes nothing", () => {
  const parent = chat();
  assert.deepEqual(promoteBranch([parent], parent.id, "x"), [parent]);
});

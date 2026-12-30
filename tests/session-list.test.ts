import { test } from "node:test";
import assert from "node:assert/strict";
import {
  formatSessionTime,
  groupSessions,
  hasSessionContent,
  searchSessions,
  sessionGroup,
  type SessionListItem,
} from "../lib/session-list";
import { createWorkspace } from "../lib/workspace";

function item(updatedAt: string, patch: Partial<SessionListItem["workspace"]> = {}): SessionListItem {
  const workspace = { ...createWorkspace(), updatedAt, ...patch };
  return { workspace, title: workspace.name, reports: 0, messages: workspace.messages.length };
}

test("sessions group by local calendar day and the requested ranges", () => {
  const now = new Date(2026, 10, 10, 12);
  assert.equal(sessionGroup(new Date(2026, 10, 10, 9).toISOString(), now), "Today");
  assert.equal(sessionGroup(new Date(2026, 10, 9, 23).toISOString(), now), "Yesterday");
  assert.equal(sessionGroup(new Date(2026, 10, 4, 12).toISOString(), now), "Previous 7 Days");
  assert.equal(sessionGroup(new Date(2026, 10, 2, 12).toISOString(), now), "Previous 30 Days");
  assert.equal(sessionGroup(new Date(2026, 9, 1, 12).toISOString(), now), "Older");
  assert.equal(sessionGroup("not-a-date", now), "Older");
});

test("groupSessions keeps the five groups in chronological UI order", () => {
  const now = new Date(2026, 10, 10, 12);
  const entries = [
    item(new Date(2026, 9, 1, 12).toISOString()),
    item(new Date(2026, 10, 9, 12).toISOString()),
    item(new Date(2026, 10, 10, 12).toISOString()),
    item(new Date(2026, 10, 2, 12).toISOString()),
    item(new Date(2026, 10, 4, 12).toISOString()),
  ];
  assert.deepEqual(
    groupSessions(entries, now).map((group) => group.label),
    ["Today", "Yesterday", "Previous 7 Days", "Previous 30 Days", "Older"]
  );
});

test("search includes titles, original plans, thread messages, and resource text", () => {
  const plan = item("2026-11-10T10:00:00.000Z", {
    name: "Kigali launch",
    plans: [{ id: "p1", text: "Test demand for local transport", at: "2026-11-10", title: "Transport" }],
    messages: [{ id: "m1", role: "assistant", text: "The permit is uncertain", at: "2026-11-10" }],
    resources: [{ id: "r1", kind: "note", title: "Interview notes", body: "Talk to five riders", folderId: null, createdAt: "2026-11-10", origin: "you" }],
  });
  for (const term of ["kigali", "transport", "permit", "riders"]) {
    assert.equal(searchSessions([plan], term).length, 1, `expected ${term} to match`);
  }
  assert.equal(searchSessions([plan], "not present").length, 0);
});

test("archived sessions are hidden unless Include Archived is selected", () => {
  const active = item("2026-11-10T10:00:00.000Z", { name: "Current" });
  const archived = item("2026-11-09T10:00:00.000Z", {
    name: "Archived plan",
    archivedAt: "2026-11-10T11:00:00.000Z",
  });
  assert.deepEqual(searchSessions([active, archived], "archived"), []);
  assert.deepEqual(searchSessions([active, archived], "archived", true).map((entry) => entry.title), ["Archived plan"]);
  assert.equal(searchSessions([active, archived], "", true).length, 2);
});

test("empty shells have no content; any message, plan, or resource counts", () => {
  const at = "2026-11-10T10:00:00.000Z";
  assert.equal(hasSessionContent(item(at)), false);
  assert.equal(
    hasSessionContent(
      item(at, { messages: [{ id: "m1", role: "user", text: "hi", at: "2026-11-10" }] })
    ),
    true
  );
  assert.equal(
    hasSessionContent(item(at, { plans: [{ id: "p1", text: "A plan", at: "2026-11-10", title: "Plan" }] })),
    true
  );
  assert.equal(
    hasSessionContent(
      item(at, {
        resources: [{ id: "r1", kind: "note", title: "Note", body: "", folderId: null, createdAt: at, origin: "you" }],
      })
    ),
    true
  );
});

test("row timestamps say only what the group heading does not", () => {
  const now = new Date(2026, 10, 10, 12);
  assert.equal(formatSessionTime(new Date(2026, 10, 10, 9).toISOString(), now), "9:00 AM");
  assert.equal(formatSessionTime(new Date(2026, 10, 9, 23).toISOString(), now), "Yesterday 11:00 PM");
  assert.equal(formatSessionTime(new Date(2026, 10, 4, 12).toISOString(), now), "Wed 12:00 PM");
  assert.equal(formatSessionTime(new Date(2026, 10, 2, 12).toISOString(), now), "Nov 2, 12:00 PM");
  assert.equal(formatSessionTime(new Date(2025, 11, 31, 12).toISOString(), now), "Dec 31, 2025, 12:00 PM");
  assert.equal(formatSessionTime("not-a-date", now), "");
});

test("equal timestamps order by title, so the list is stable between renders", () => {
  const at = "2026-11-10T10:00:00.000Z";
  const b = item(at, { name: "Bravo" });
  const a = item(at, { name: "Alpha" });
  assert.deepEqual(
    searchSessions([b, a], "").map((entry) => entry.title),
    ["Alpha", "Bravo"]
  );
});

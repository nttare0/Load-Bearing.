import { test } from "node:test";
import assert from "node:assert/strict";
import { fetchPulls, GITHUB_REPO, parsePulls } from "../lib/github";

/**
 * The side panel's pull-request list, at the fetch boundary. The mapping
 * that matters: a merged pull request is neither open nor closed — GitHub
 * says `state: "closed"` with a `merged_at` timestamp — and malformed rows
 * drop instead of rendering as phantom entries.
 */

const payload = [
  {
    number: 45,
    title: "The assistant chats; it does not act in other apps",
    html_url: "https://github.com/example/pull/45",
    state: "closed",
    merged_at: "2026-12-28T21:38:25Z",
  },
  {
    number: 46,
    title: "A change still being written",
    html_url: "https://github.com/example/pull/46",
    state: "open",
    merged_at: null,
  },
  {
    number: 44,
    title: "Closed without merging",
    html_url: "https://github.com/example/pull/44",
    state: "closed",
    merged_at: null,
  },
  { number: "not-a-number", title: "Broken row", html_url: 7, state: "open" },
  "not even an object",
];

test("pulls are read as merged, open, and closed — and broken rows drop", () => {
  const rows = parsePulls(payload);
  assert.equal(rows.length, 3);
  assert.deepEqual(
    rows.map((r) => [r.number, r.state]),
    [
      [45, "merged"],
      [46, "open"],
      [44, "closed"],
    ]
  );
  assert.equal(rows[0].title, "The assistant chats; it does not act in other apps");
  assert.equal(rows[0].url, "https://github.com/example/pull/45");
});

test("a non-list answer reads as no pull requests, not as a crash", () => {
  assert.deepEqual(parsePulls({ message: "Bad credentials" }), []);
  assert.deepEqual(parsePulls(null), []);
});

test("fetchPulls asks GitHub for this repo, newest first, and maps the answer", async () => {
  let asked = "";
  const stub = async (input: unknown) => {
    asked = String(input);
    return { ok: true, status: 200, json: async () => payload } as Response;
  };
  const rows = await fetchPulls(stub as typeof fetch);
  assert.match(asked, new RegExp(`api\\.github\\.com/repos/${GITHUB_REPO.replace(".", "\\.")}/pulls`));
  assert.match(asked, /state=all/);
  assert.match(asked, /sort=updated/);
  assert.equal(rows.length, 3);
  assert.equal(rows[0].state, "merged");
});

test("a failed answer throws, so the panel can say GitHub was unreachable", async () => {
  const stub = async () => ({ ok: false, status: 503, json: async () => ({}) }) as Response;
  await assert.rejects(fetchPulls(stub as typeof fetch), /GitHub answered 503/);
});

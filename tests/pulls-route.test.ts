import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { GET } from "../app/api/pulls/route";

/**
 * The side panel's data hop, at the route boundary. The browser-direct
 * fetch failed in the wild, so the panel now reads `/api/pulls`: GitHub is
 * asked server-side, the answer carries counts for the header line, and a
 * GitHub failure is a 502 with a sentence — never an empty list.
 */

const realFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = realFetch;
});

const payload = [
  {
    number: 46,
    title: "A change still being written",
    html_url: "https://github.com/example/pull/46",
    state: "open",
    merged_at: null,
    updated_at: "2026-12-28T11:00:00Z",
  },
  {
    number: 45,
    title: "Merged and done",
    html_url: "https://github.com/example/pull/45",
    state: "closed",
    merged_at: "2026-12-28T21:38:25Z",
    updated_at: "2026-12-28T21:38:25Z",
  },
];

test("GET returns the mapped pulls with header counts", async () => {
  let asked = "";
  let userAgent = "";
  globalThis.fetch = (async (input: unknown, init?: { headers?: Record<string, string> }) => {
    asked = String(input);
    userAgent = init?.headers?.["User-Agent"] ?? "";
    return { ok: true, status: 200, json: async () => payload } as Response;
  }) as typeof fetch;

  const response = await GET();
  assert.equal(response.status, 200);
  const data = (await response.json()) as {
    pulls: { number: number; state: string; updatedAt: string }[];
    counts: { open: number; merged: number; closed: number };
  };
  assert.match(asked, /api\.github\.com\/repos\/nttare0\/Load-Bearing\.\/pulls/);
  assert.equal(userAgent, "load-bearing-side-panel");
  assert.equal(data.pulls.length, 2);
  assert.equal(data.pulls[0].state, "open");
  assert.equal(data.pulls[1].state, "merged");
  assert.equal(data.pulls[0].updatedAt, "2026-12-28T11:00:00Z");
  assert.deepEqual(data.counts, { open: 1, merged: 1, closed: 0 });
});

test("an unreachable GitHub is a 502 with a sentence, not an empty list", async () => {
  globalThis.fetch = (async () => {
    throw new Error("network unreachable");
  }) as typeof fetch;

  const response = await GET();
  assert.equal(response.status, 502);
  const data = (await response.json()) as { error?: string };
  assert.match(data.error ?? "", /GitHub could not be reached/);
});

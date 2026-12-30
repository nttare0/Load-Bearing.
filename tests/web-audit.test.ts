import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import sitemap from "../app/sitemap";
import manifest from "../app/manifest";
import { GET } from "../app/api/health/route";
import { SITE_URL } from "../lib/site";

/**
 * The web-surface audit, pinned:
 *  - the sitemap lists every public route (showcases included) and no private one,
 *    and its `lastModified` dates are content dates, not generation timestamps;
 *  - the manifest is installable and themed like the viewport;
 *  - `/api/health?check=…` spends model calls, so it is budgeted — the plain
 *    reading the app polls stays free and uncacheable.
 */

test("the sitemap lists the public routes, showcases included, and no private ones", () => {
  const urls = sitemap().map((entry) => entry.url);

  for (const path of [
    "",
    "/showcase/ai-attachment",
    "/showcase/ai-citations",
    "/showcase/ai-code-run",
    "/showcase/ai-connect",
    "/privacy",
    "/terms",
  ]) {
    assert.ok(urls.includes(`${SITE_URL}${path}`), `missing ${path || "/"}`);
  }
  assert.equal(urls.length, 7);
  assert.ok(!urls.some((u) => u.includes("/settings") || u.includes("/r/") || u.includes("/api/")));
});

test("sitemap lastModified is a content date, not the moment of generation", () => {
  const entries = sitemap();
  const legal = entries.find((e) => e.url.endsWith("/privacy"));
  const home = entries.find((e) => e.priority === 1);
  const legalTime = legal?.lastModified instanceof Date ? legal.lastModified.getTime() : String(legal?.lastModified);
  const homeTime = home?.lastModified instanceof Date ? home.lastModified.getTime() : String(home?.lastModified);

  // Matches the "updated 30 December 2026" printed on the legal pages.
  assert.equal(legalTime, Date.UTC(2026, 11, 30));
  assert.equal(homeTime, Date.UTC(2026, 11, 29));
});

test("the manifest is installable and matches the viewport theme", () => {
  const m = manifest();
  assert.equal(m.name, "Load-Bearing");
  assert.equal(m.start_url, "/");
  assert.equal(m.display, "standalone");
  assert.equal(m.theme_color, "#f9f9f9");
  assert.equal(m.background_color, "#f9f9f9");
  assert.equal(m.icons?.length, 1);
  assert.equal(m.icons?.[0]?.src, "/icon.svg");
});

test("plain health is uncacheable and costs nothing from the check budget", async () => {
  const res = await GET(
    new Request("http://localhost/api/health", {
      headers: { "user-agent": "web-audit-plain", "x-forwarded-for": "203.0.113.9" },
    })
  );
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("cache-control"), "no-store");
  const body = (await res.json()) as { ok?: boolean };
  assert.equal(body.ok, true);
});

// Skipped where a real key is in the environment: with one configured, a
// `?check=1` call ahead of the limit would spend a real model token.
test(
  "health ?check= is rate-limited per caller",
  { skip: Boolean(process.env.GEMINI_API_KEY || process.env.ANTHROPIC_API_KEY || process.env.OPENAI_API_KEY) },
  async () => {
    const mk = () =>
      new Request("http://localhost/api/health?check=1", {
        headers: { "user-agent": "web-audit-check", "x-forwarded-for": "203.0.113.7" },
      });

    let limited: Response | null = null;
    for (let i = 0; i < 25 && !limited; i++) {
      const res = await GET(mk());
      if (res.status === 429) limited = res;
      else assert.equal(res.status, 200);
    }

    assert.ok(limited, "the diagnostic budget must eventually say no");
    assert.ok(limited.headers.get("retry-after"), "a limited answer says when to retry");
    assert.equal(limited.headers.get("cache-control"), "no-store");

    // The plain reading is a different budget — it never runs out.
    const plain = await GET(
      new Request("http://localhost/api/health", {
        headers: { "user-agent": "web-audit-check", "x-forwarded-for": "203.0.113.7" },
      })
    );
    assert.equal(plain.status, 200);
  }
);

/**
 * From the panel screenshots: `--to-line` is a line-height token (1.5), so
 * `border-[var(--to-line)]` silently fell back to `currentColor` and every
 * card/button border rendered near-black instead of the intended hairline.
 * And the threaded TopBar hid its panel toggle below `xl`, stranding mobile
 * users out of the drawer once a chat had messages.
 */
test("borders use the colour token, and the threaded top bar can open the mobile panel", () => {
  const root = new URL("..", import.meta.url).pathname;
  const sources: { file: string; text: string }[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (/\.tsx$/.test(entry.name)) sources.push({ file: path, text: readFileSync(path, "utf8") });
    }
  };
  walk(join(root, "components"));
  walk(join(root, "app"));

  for (const { file, text } of sources) {
    assert.ok(!text.includes("border-[var(--to-line)]"), `${file} borders with the line-height token`);
    assert.ok(!text.includes("$rounded-full"), `${file} has the mangled rounded-full class`);
  }

  const topBar = sources.find((s) => s.file.endsWith(join("components", "TopBar.tsx")))?.text ?? "";
  assert.ok(topBar.includes("mobilePanelOpen"), "TopBar must drive the mobile drawer state");
  assert.ok(!topBar.includes("hidden items-center"), "TopBar panel toggle must not be hidden below xl");

  const legal = sources.find((s) => s.file.endsWith(join("components", "LegalPage.tsx")))?.text ?? "";
  assert.ok(legal.includes("nttare0@gmail.com"), "legal pages publish the operator contact");
  assert.ok(!legal.includes("replace this line"), "legal pages carry no contact placeholder");
});

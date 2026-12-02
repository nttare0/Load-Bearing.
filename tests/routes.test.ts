import assert from "node:assert/strict";
import { test } from "node:test";

import { ARENAS, resolveLeaderboard } from "../lib/arena/leaderboard";
import { POSTS, postDate, sortedPosts } from "../lib/arena/posts";
import { blogRoutes, leaderboardRoutes, sitemapEntries } from "../lib/arena/routes";
import { SNAPSHOTS } from "../lib/arena/snapshots";
import { getMode } from "../lib/arena/workspace";

/**
 * The source's own URL lists, captured on 2 December 2026. They are the ground
 * truth for "every page": if a URL is in one of these, this site must answer
 * it, and if the data files lose one, this test fails.
 */
const SOURCE_MAIN_SITEMAP = `
/
/side-by-side
/direct
/image
/search
/video
/code
/agent
/how-it-works
/faq
/blog
/careers
/company/about
/privacy-policy
/terms-of-use
/cookie-policy
/leaderboard
/leaderboard/agent
/leaderboard/chat/text
/leaderboard/chat/text/chinese
/leaderboard/chat/text/coding
/leaderboard/chat/text/creative-writing
/leaderboard/chat/text/english
/leaderboard/chat/text/exclude-ties
/leaderboard/chat/text/expert
/leaderboard/chat/text/french
/leaderboard/chat/text/german
/leaderboard/chat/text/hard-prompts
/leaderboard/chat/text/hard-prompts-english
/leaderboard/chat/text/industry-business-and-management-and-financial-operations
/leaderboard/chat/text/industry-entertainment-and-sports-and-media
/leaderboard/chat/text/industry-legal-and-government
/leaderboard/chat/text/industry-life-and-physical-and-social-science
/leaderboard/chat/text/industry-mathematical
/leaderboard/chat/text/industry-medicine-and-healthcare
/leaderboard/chat/text/industry-software-and-it-services
/leaderboard/chat/text/industry-writing-and-literature-and-language
/leaderboard/chat/text/instruction-following
/leaderboard/chat/text/japanese
/leaderboard/chat/text/korean
/leaderboard/chat/text/longer-query
/leaderboard/chat/text/math
/leaderboard/chat/text/multi-turn
/leaderboard/chat/text/non-english
/leaderboard/chat/text/polish
/leaderboard/chat/text/russian
/leaderboard/chat/text/spanish
/leaderboard/chat/search
/leaderboard/chat/vision
/leaderboard/chat/vision/captioning
/leaderboard/chat/vision/chinese
/leaderboard/chat/vision/creative-writing
/leaderboard/chat/vision/diagram
/leaderboard/chat/vision/english
/leaderboard/chat/vision/entity-recognition
/leaderboard/chat/vision/homework
/leaderboard/chat/vision/humor
/leaderboard/chat/vision/ocr
/leaderboard/chat/document
/leaderboard/code/webdev
/leaderboard/code/webdev/brand-marketing
/leaderboard/code/webdev/consumer-product
/leaderboard/code/webdev/content-creation-tools
/leaderboard/code/webdev/data-analytics
/leaderboard/code/webdev/frontend
/leaderboard/code/webdev/fullstack
/leaderboard/code/webdev/gaming
/leaderboard/code/webdev/html
/leaderboard/code/webdev/react
/leaderboard/code/webdev/reference-based-design
/leaderboard/code/webdev/simulations
/leaderboard/code/image-to-webdev
/leaderboard/image/text-to-image
/leaderboard/image/text-to-image/agentic
/leaderboard/image/text-to-image/3d-modeling
/leaderboard/image/text-to-image/art
/leaderboard/image/text-to-image/cartoon
/leaderboard/image/text-to-image/commercial-design
/leaderboard/image/text-to-image/photorealistic
/leaderboard/image/text-to-image/portraits
/leaderboard/image/text-to-image/text-rendering
/leaderboard/image/image-edit/single-image
/leaderboard/image/image-edit/single-image-agentic
/leaderboard/image/image-edit/single-image-3d-modeling
/leaderboard/image/image-edit/single-image-art
/leaderboard/image/image-edit/single-image-cartoon
/leaderboard/image/image-edit/single-image-commercial-design
/leaderboard/image/image-edit/single-image-photorealistic
/leaderboard/image/image-edit/single-image-portraits
/leaderboard/image/image-edit/single-image-text-rendering
/leaderboard/image/image-edit/multi-image
/leaderboard/image/image-edit/multi-image-agentic
/leaderboard/image/image-edit/multi-image-3d-modeling
/leaderboard/image/image-edit/multi-image-art
/leaderboard/image/image-edit/multi-image-cartoon
/leaderboard/image/image-edit/multi-image-commercial-design
/leaderboard/image/image-edit/multi-image-photorealistic
/leaderboard/image/image-edit/multi-image-portraits
/leaderboard/image/image-edit/multi-image-text-rendering
/leaderboard/video/image-to-video
/leaderboard/video/text-to-video
/leaderboard/video/video-edit
`
  .split("\n")
  .map((line) => line.trim())
  .filter(Boolean);

/** Routes the source allows in robots.txt but keeps out of its sitemap. */
const SOURCE_ROBOTS_ALLOW = `
/chat
/max
/text
/text/side-by-side
/text/direct
/image/side-by-side
/image/direct
/search/side-by-side
/search/direct
/code/side-by-side
/code/direct
`
  .split("\n")
  .map((line) => line.trim())
  .filter(Boolean);

const SOURCE_BLOG_SITEMAP = `
/blog
/blog/category/news
/blog/category/research
/blog/category/product
/blog/agent-categories-and-cost
/blog/academic-partnerships-program-first-cohort
/blog/max-router-tops-agent-arena
/blog/llm-judge-self-preference
/blog/factuality-in-arena
/blog/post-training-text-to-image-models
/blog/ai-alignment-index
/blog/how-ai-is-changing-our-design-process
/blog/arena-100m-revenue
/blog/coding-agents-harness-tax
/blog/connectors-in-agent-mode
/blog/academic-program-fall-2026
/blog/introducing-the-agent-arena-index
/blog/fullstack-code-arena
/blog/autoeval-scores
/blog/interaction-as-a-judge
/blog/introducing-the-arena-3d-leaderboard
/blog/coding-in-agent-mode
/blog/series-b
/blog/lmarena-community-updates-looking-ahead
/blog/webdev-arena
/blog/repochat-arena
/blog/arena-explorer
/blog/code-editing-in-copilot-arena-copilot
/blog/copilot-arena
/blog/arena-category
/blog/preference-proxy-evaluations
/blog/extended-arena
/blog/redteam-arena
/blog/chatbot-arena-conversation-dataset-release
/blog/style-control
/blog/agent-arena-2024
/blog/multimodal
/blog/hard-prompts
/blog/new-beta
/blog/sentiment-control
/blog/two-year-celebration
/blog/hello-from-lmarena
/blog/new-lmarena
/blog/freshness
/blog/llama3
/blog/lmsys-chatbot-arena-kaggle-competition
/blog/arena-hard
/blog/policy
/blog/chatbot-arena-update
/blog/llm-decontaminator
/blog/dataset
/blog/chatbot-arena-leaderboard-updates-week-8
/blog/chatbot-arena-leaderboard-updates-week-4
/blog/chatbot-arena-leaderboard-updates-week-2
/blog/arena
/blog/search-arena
/blog/our-response
/blog/opendata-july2025
/blog/search-arena-update
/blog/introducing-biomedarena
/blog/nano-banana
/blog/ai-evaluations
/blog/arena-expert
/blog/re-introducing-vision-arena-categories
/blog/code-arena
/blog/ranking-method
/blog/arena-expert-model-comparison
/blog/arena-rank
/blog/series-a
/blog/video-arena
/blog/lmarena-is-now-arena
/blog/introducing-max
/blog/image-arena-improvements
/blog/academic-partnerships-program
/blog/inside-bullshitbench
/blog/multimodal-max
/blog/march-2026-arena-updates
/blog/arena-leaderboard-dataset
/blog/new-categories-code-arena
/blog/agent-mode
/blog/agent-arena-methodology
`
  .split("\n")
  .map((line) => line.trim())
  .filter(Boolean);

const strip = (path: string) => path.replace(/^\//, "");
const known = new Set(sitemapEntries().map((entry) => entry.path));

test("every URL in the source's main sitemap is a route here", () => {
  const missing = SOURCE_MAIN_SITEMAP.map(strip).filter((path) => !known.has(path));
  assert.deepEqual(missing, []);
});

test("every workspace route the source allows in robots.txt is a route here", () => {
  const missing = SOURCE_ROBOTS_ALLOW.map(strip).filter((path) => !known.has(path));
  assert.deepEqual(missing, []);
});

test("every URL in the source's blog sitemap is a route here", () => {
  const missing = SOURCE_BLOG_SITEMAP.map(strip).filter((path) => !known.has(path));
  assert.deepEqual(missing, []);
});

test("the sitemap has no duplicates and no confirmation page", () => {
  const paths = sitemapEntries().map((entry) => entry.path);
  assert.equal(new Set(paths).size, paths.length);
  assert.ok(!paths.includes("thank-you"));
});

test("every leaderboard path resolves to an arena, and category paths to a category", () => {
  for (const route of leaderboardRoutes()) {
    if (route === "leaderboard") continue;
    const path = route.slice("leaderboard/".length);
    const resolved = resolveLeaderboard(path.split("/"));
    assert.ok(resolved, `${path} should resolve`);
    if (path === resolved.arena.path) {
      assert.equal(resolved.category, undefined, `${path} is an arena page`);
    } else {
      assert.ok(resolved.category, `${path} should resolve to a category`);
      assert.ok(
        resolved.arena.categories.some((c) => c.slug === resolved.category?.slug),
        `${path} category should belong to ${resolved.arena.path}`
      );
    }
  }
});

test("unknown leaderboard paths do not resolve", () => {
  assert.equal(resolveLeaderboard(["chat", "nope"]), null);
  assert.equal(resolveLeaderboard(["chat", "text", "nope"]), null);
  assert.equal(resolveLeaderboard(["nope"]), null);
  assert.equal(resolveLeaderboard(["image", "image-edit", "single-image-nope"]), null);
});

test("image-edit categories are siblings of their arena page, not children", () => {
  const single = resolveLeaderboard(["image", "image-edit", "single-image", "art"]);
  assert.equal(single, null, "the nested form is not a URL");
  const sibling = resolveLeaderboard(["image", "image-edit", "single-image-art"]);
  assert.equal(sibling?.arena.path, "image/image-edit/single-image");
  assert.equal(sibling?.category?.slug, "single-image-art");
});

test("every arena has a snapshot with ranked rows and a frontier", () => {
  for (const arena of ARENAS) {
    const snapshot = SNAPSHOTS[arena.path];
    assert.ok(snapshot, `${arena.path} needs a snapshot`);
    assert.ok(snapshot.rows.length > 0, `${arena.path} needs rows`);
    assert.ok(snapshot.frontier.length > 0, `${arena.path} needs a frontier`);
    assert.deepEqual(
      snapshot.rows.map((row) => row[0]),
      snapshot.rows.map((_, index) => index + 1),
      `${arena.path} ranks should run 1..n`
    );
    for (const row of snapshot.rows) {
      assert.ok(row[1].length > 0, `${arena.path} row ${row[0]} needs a model name`);
      assert.ok(Number.isFinite(row[3]), `${arena.path} row ${row[0]} needs a score`);
      assert.ok(row[4] === null || row[4] > 0, `${arena.path} row ${row[0]} needs a cost or null`);
    }
  }
});

test("every workspace route has a mode", () => {
  for (const path of ["", "chat", "side-by-side", "direct", "max", "text", "image", "search", "video", "code", "agent"]) {
    assert.ok(getMode(path), `${path || "/"} needs a mode`);
  }
});

test("posts have unique slugs and titles, a date, and at least one category", () => {
  const slugs = POSTS.map((post) => post.slug);
  const titles = POSTS.map((post) => post.title);
  assert.equal(new Set(slugs).size, slugs.length);
  assert.equal(new Set(titles).size, titles.length);
  for (const post of POSTS) {
    assert.match(postDate(post), /^\d{4}-\d{2}-\d{2}$/, `${post.slug} needs a date`);
    assert.ok(post.categories.length > 0, `${post.slug} needs a category`);
    assert.ok(post.summary.length > 0, `${post.slug} needs a summary`);
    if (post.captured) assert.ok(post.body.length > 0, `${post.slug} is captured, so it needs a body`);
  }
});

test("posts are listed newest first", () => {
  const dates = sortedPosts().map(postDate);
  assert.deepEqual(dates, [...dates].sort().reverse());
});

test("every post is reachable from a blog route", () => {
  const routes = new Set(blogRoutes());
  for (const post of POSTS) assert.ok(routes.has(`blog/${post.slug}`), `${post.slug} missing from routes`);
});

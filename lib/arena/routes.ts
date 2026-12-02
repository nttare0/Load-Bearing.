/**
 * The route inventory.
 *
 * Every public URL the site answers, in one place, so the sitemap, the tests
 * and the navigation cannot drift apart. Workspace routes and content routes
 * are fixed lists; leaderboard and blog routes are derived from their data.
 */

import { leaderboardPaths } from "./leaderboard";
import { BLOG_CATEGORIES, POSTS, postDate } from "./posts";

/** The app shell: the composer and its modes. `""` is the home page. */
export const WORKSPACE_ROUTES = [
  "",
  "chat",
  "side-by-side",
  "direct",
  "max",
  "text",
  "text/side-by-side",
  "text/direct",
  "image",
  "image/side-by-side",
  "image/direct",
  "search",
  "search/side-by-side",
  "search/direct",
  "video",
  "code",
  "code/side-by-side",
  "code/direct",
  "agent",
] as const;

/** Editorial, company and legal pages. */
export const CONTENT_ROUTES = [
  "how-it-works",
  "faq",
  "blog",
  "careers",
  "company/about",
  "company/leaderboard-changelog",
  "company/product-changelog",
  "resources/agent-arena-signals",
  "privacy-policy",
  "terms-of-use",
  "cookie-policy",
] as const;

/** Pages that exist for the product rather than the mirror. */
export const UTILITY_ROUTES = ["thank-you"] as const;

export type SitemapEntry = {
  path: string;
  lastModified?: string;
  changeFrequency: "daily" | "weekly" | "monthly" | "yearly";
  priority: number;
};

const CONTENT_META: Record<(typeof CONTENT_ROUTES)[number], Pick<SitemapEntry, "changeFrequency" | "priority">> = {
  "how-it-works": { changeFrequency: "monthly", priority: 0.7 },
  faq: { changeFrequency: "monthly", priority: 0.6 },
  blog: { changeFrequency: "weekly", priority: 0.7 },
  careers: { changeFrequency: "weekly", priority: 0.6 },
  "company/about": { changeFrequency: "monthly", priority: 0.7 },
  "company/leaderboard-changelog": { changeFrequency: "weekly", priority: 0.5 },
  "company/product-changelog": { changeFrequency: "weekly", priority: 0.5 },
  "resources/agent-arena-signals": { changeFrequency: "monthly", priority: 0.5 },
  "privacy-policy": { changeFrequency: "monthly", priority: 0.3 },
  "terms-of-use": { changeFrequency: "monthly", priority: 0.3 },
  "cookie-policy": { changeFrequency: "monthly", priority: 0.3 },
};

/** Leaderboard paths, index first, each with its `/leaderboard` prefix. */
export function leaderboardRoutes(): string[] {
  return leaderboardPaths().map((path) => (path === "leaderboard" ? path : `leaderboard/${path}`));
}

/** Blog paths: the index, one page per category, and every post. */
export function blogRoutes(): string[] {
  return [
    "blog",
    ...BLOG_CATEGORIES.map((category) => `blog/category/${category}`),
    ...POSTS.map((post) => `blog/${post.slug}`),
  ];
}

/**
 * Everything that belongs in the sitemap. `/thank-you` is left out on purpose:
 * it is a confirmation page, not a destination.
 */
export function sitemapEntries(): SitemapEntry[] {
  const workspace: SitemapEntry[] = WORKSPACE_ROUTES.map((path) => ({
    path,
    changeFrequency: "daily",
    priority: path === "" ? 1 : 0.9,
  }));

  const content: SitemapEntry[] = CONTENT_ROUTES.map((path) => ({
    path,
    ...CONTENT_META[path],
  }));

  const leaderboard: SitemapEntry[] = leaderboardRoutes().map((path) => ({
    path,
    changeFrequency: "daily",
    priority: 0.8,
  }));

  const blog: SitemapEntry[] = [
    { path: "blog/category/news", changeFrequency: "weekly", priority: 0.5 },
    { path: "blog/category/research", changeFrequency: "weekly", priority: 0.5 },
    { path: "blog/category/product", changeFrequency: "weekly", priority: 0.5 },
    ...POSTS.map((post) => ({
      path: `blog/${post.slug}`,
      lastModified: postDate(post),
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
  ];

  return [...workspace, ...content, ...leaderboard, ...blog];
}

/** The count the sitemap should report, used by the tests. */
export function routeCount(): number {
  return sitemapEntries().length;
}

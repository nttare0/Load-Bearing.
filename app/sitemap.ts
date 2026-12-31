import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/**
 * Every public route, and nothing else.
 *
 * The API routes and `/r/[id]` are excluded on purpose: `/r/<id>` is a shared
 * report, which is private to whoever holds the link, and listing ids in a
 * sitemap would publish them. `/settings` is excluded too — it is a
 * device-local page with nothing to index. The four `/showcase/*` component
 * pages are public on purpose (each carries its own title and description),
 * so they belong here like any other public route.
 *
 * `lastModified` is a date, not a timestamp of when this file happened to be
 * generated: `new Date()` would tell crawlers every page changed today on
 * every deploy, which is the one claim a sitemap must not cry wolf about.
 * Bump a constant when that page's content actually changes. The legal date
 * matches the "updated" date printed on the pages themselves.
 */
const LEGAL_LAST_MODIFIED = new Date("2026-12-30T00:00:00Z");
const CONTENT_LAST_MODIFIED = new Date("2026-12-29T00:00:00Z");

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: SITE_URL,
      lastModified: CONTENT_LAST_MODIFIED,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${SITE_URL}/showcase/ai-attachment`,
      lastModified: CONTENT_LAST_MODIFIED,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${SITE_URL}/showcase/ai-citations`,
      lastModified: CONTENT_LAST_MODIFIED,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${SITE_URL}/showcase/ai-code-run`,
      lastModified: CONTENT_LAST_MODIFIED,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${SITE_URL}/showcase/ai-connect`,
      lastModified: CONTENT_LAST_MODIFIED,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${SITE_URL}/privacy`,
      lastModified: LEGAL_LAST_MODIFIED,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/terms`,
      lastModified: LEGAL_LAST_MODIFIED,
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];
}

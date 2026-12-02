import type { MetadataRoute } from "next";

import { sitemapEntries } from "@/lib/arena/routes";
import { SITE_URL, SNAPSHOT_DATE } from "@/lib/site";

/**
 * Every public route, generated from the route inventory rather than typed by
 * hand, so the sitemap cannot drift from what the site actually serves.
 *
 * `lastModified` is the date the content was captured: the source's own date
 * where one is known (blog posts), and the capture date otherwise. Pages with
 * no date of their own are never given "now", which would claim an update
 * that did not happen.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const captured = new Date(`${SNAPSHOT_DATE}T00:00:00Z`);

  return sitemapEntries().map((entry) => ({
    url: entry.path ? `${SITE_URL}/${entry.path}` : SITE_URL,
    lastModified: entry.lastModified ? new Date(`${entry.lastModified}T00:00:00Z`) : captured,
    changeFrequency: entry.changeFrequency,
    priority: entry.priority,
  }));
}

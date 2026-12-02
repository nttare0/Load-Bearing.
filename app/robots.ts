import type { MetadataRoute } from "next";

import { INDEXABLE, SITE_URL } from "@/lib/site";

/**
 * `/api/` is disallowed because there is nothing there to index. `/thank-you`
 * is a confirmation page, not a destination. When the deployment is marked
 * non-indexable the whole site is disallowed instead.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      INDEXABLE
        ? { userAgent: "*", allow: "/", disallow: ["/api/", "/thank-you"] }
        : { userAgent: "*", disallow: "/" },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}

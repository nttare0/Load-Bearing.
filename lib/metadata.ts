/**
 * One place that builds a page's metadata, so every route gets a unique title
 * and description, a canonical URL, and a share card of its own.
 *
 * The card image is rendered on request by `/api/og` from the page's own title
 * and kicker, which is how each page gets its own 1200x630 image without one
 * file per route.
 */

import type { Metadata } from "next";

import { INDEXABLE, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "./site";

export type PageMeta = {
  /** The page's own title, without the site name. */
  title: string;
  description: string;
  /** Path below the site root, with a leading slash. */
  path: string;
  /** Small label above the title on the share card. */
  kicker?: string;
  type?: "website" | "article";
  publishedTime?: string;
  modifiedTime?: string;
  /** Overrides the generated card, for example with a post's cover photo. */
  image?: { url: string; alt: string; width?: number; height?: number };
};

export function ogImage(title: string, kicker?: string): string {
  const params = new URLSearchParams({ title });
  if (kicker) params.set("kicker", kicker);
  return `/api/og?${params.toString()}`;
}

export function pageMetadata({ title, description, path, kicker, type = "website", publishedTime, modifiedTime, image }: PageMeta): Metadata {
  const url = `${SITE_URL}${path === "/" ? "" : path}`;
  const card = image ?? { url: ogImage(title, kicker), alt: `${title} — ${SITE_NAME}` };
  const fullTitle = `${title} — ${SITE_NAME}`;

  return {
    title,
    description,
    alternates: { canonical: url },
    robots: INDEXABLE ? undefined : { index: false, follow: false },
    openGraph: {
      title: fullTitle,
      description,
      url,
      siteName: SITE_NAME,
      type,
      images: [{ url: card.url, width: card.width ?? 1200, height: card.height ?? 630, alt: card.alt }],
      ...(type === "article" && publishedTime ? { publishedTime } : {}),
      ...(type === "article" && modifiedTime ? { modifiedTime } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: [card.url],
    },
  };
}

/** The root layout's defaults, used by pages that do not export their own. */
export const rootMetadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} — compare the AI frontier`,
    template: `%s — ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  robots: INDEXABLE ? undefined : { index: false, follow: false },
  openGraph: {
    title: `${SITE_NAME} — compare the AI frontier`,
    description: SITE_DESCRIPTION,
    type: "website",
    siteName: SITE_NAME,
    url: SITE_URL,
    images: [{ url: ogImage("Compare the AI frontier"), width: 1200, height: 630, alt: `${SITE_NAME} — compare the AI frontier` }],
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME} — compare the AI frontier`,
    description: SITE_DESCRIPTION,
    images: [ogImage("Compare the AI frontier")],
  },
};

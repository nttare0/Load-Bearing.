/**
 * Where this deployment actually lives.
 *
 * Needed because `metadataBase` and `sitemap.ts` must emit absolute URLs, and a
 * wrong host in an `og:image` is a broken share card. The order is deliberate:
 * an explicit env var wins, then Vercel's own production domain, then localhost
 * so development never produces a card pointing at the real site.
 *
 * `VERCEL_PROJECT_PRODUCTION_URL` is Vercel's documented variable for the stable
 * production domain (as opposed to `VERCEL_URL`, which is the per-deployment
 * preview host). It has no protocol, so one is added.
 */
export const SITE_URL = (() => {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) return explicit.startsWith("http") ? explicit : `https://${explicit}`;

  const production = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (production) return `https://${production}`;

  const preview = process.env.VERCEL_URL?.trim();
  if (preview) return `https://${preview}`;

  return "http://localhost:3000";
})();

/** The site's name, used as the metadata title suffix. */
export const SITE_NAME = "Arena";

/** One sentence, used as the fallback description everywhere. */
export const SITE_DESCRIPTION =
  "Compare frontier AI models side by side, vote on the answers, and explore community-driven leaderboards for chat, code, image, video and agents.";

/** The line the hero and the share card use. */
export const SITE_TAGLINE = "The frontier, compared.";

/**
 * Whether search engines may index this deployment. A clone of somebody else's
 * site is usually better kept out of the index; flip this to `false` (or set
 * `NEXT_PUBLIC_INDEXABLE=0`) and every page emits `noindex`.
 */
export const INDEXABLE = process.env.NEXT_PUBLIC_INDEXABLE !== "0";

/**
 * A real support address belongs here before launch. While it is unset the
 * footer shows a clearly marked placeholder rather than an invented address.
 */
export const CONTACT_EMAIL: string | null = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || null;

/** The site this clone mirrors, linked as the source for every captured figure. */
export const SOURCE_URL = "https://arena.ai";

/** The date the leaderboard and blog snapshots were captured. */
export const SNAPSHOT_DATE = "2026-12-02";

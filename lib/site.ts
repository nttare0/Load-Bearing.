/**
 * Where this deployment actually lives.
 *
 * Needed because `metadataBase` and `sitemap.ts` must emit absolute URLs, and a
 * wrong host in an `og:image` is a broken share card.
 *
 * The order matters. A branch preview must describe *itself*: canonical links
 * and a sitemap that point at the production domain would claim the preview's
 * pages live somewhere else, and on a preview of a replace-everything rewrite
 * that somewhere else is still the old site. So an explicit env var wins, then
 * the host for this environment — the branch alias on a preview, the project's
 * production domain in production — and only then the per-deployment host and
 * localhost.
 *
 * Vercel's variables carry no protocol, so one is added.
 */
export const SITE_URL = (() => {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) return explicit.startsWith("http") ? explicit : `https://${explicit}`;

  const production = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  const branch = process.env.VERCEL_BRANCH_URL?.trim();
  const deployment = process.env.VERCEL_URL?.trim();

  const host = process.env.VERCEL_ENV === "production" ? (production ?? branch ?? deployment) : (branch ?? deployment ?? production);
  if (host) return `https://${host}`;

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

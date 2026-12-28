/**
 * The repository facts the side panel shows.
 *
 * One public read: the pull-request list of this repo, straight from the
 * GitHub API. No token, no server hop — the repo is public, and the panel
 * says so honestly when GitHub cannot be reached instead of inventing rows.
 */

export const GITHUB_REPO = "nttare0/Load-Bearing.";
export const GITHUB_REPO_URL = `https://github.com/${GITHUB_REPO}`;
export const VERCEL_PROJECT_URL = "https://vercel.com/nttare/load-bearing";

export interface PullRequestRow {
  number: number;
  title: string;
  url: string;
  state: "open" | "merged" | "closed";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** GitHub's pull payload, narrowed to what a row needs. Anything else drops. */
export function parsePulls(value: unknown): PullRequestRow[] {
  if (!Array.isArray(value)) return [];
  const rows: PullRequestRow[] = [];
  for (const item of value) {
    if (!isRecord(item)) continue;
    const { number, title, html_url: url, state, merged_at: mergedAt } = item;
    if (
      typeof number !== "number" ||
      typeof title !== "string" ||
      typeof url !== "string" ||
      (state !== "open" && state !== "closed")
    ) {
      continue;
    }
    rows.push({
      number,
      title,
      url,
      state: typeof mergedAt === "string" && mergedAt ? "merged" : state,
    });
  }
  return rows;
}

/**
 * The most recently updated pull requests, newest first — the same order the
 * panel list reads in. Throws on a non-200 so the caller can say GitHub was
 * unreachable rather than show an empty list as if it were the truth.
 */
export async function fetchPulls(fetchFn: typeof fetch = fetch): Promise<PullRequestRow[]> {
  const response = await fetchFn(
    `https://api.github.com/repos/${GITHUB_REPO}/pulls?state=all&per_page=8&sort=updated&direction=desc`,
    { headers: { Accept: "application/vnd.github+json" } }
  );
  if (!response.ok) {
    throw new Error(`GitHub answered ${response.status} while listing pull requests`);
  }
  return parsePulls(await response.json());
}

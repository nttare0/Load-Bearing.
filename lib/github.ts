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
  updatedAt: string;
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
    const {
      number,
      title,
      html_url: url,
      state,
      merged_at: mergedAt,
      updated_at: updatedAt,
    } = item;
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
      updatedAt: typeof updatedAt === "string" ? updatedAt : "",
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
    {
      headers: {
        Accept: "application/vnd.github+json",
        // GitHub asks every client to identify itself; a server-side fetch
        // that omits this is the one that gets the mystery 403.
        "User-Agent": "load-bearing-side-panel",
      },
    }
  );
  if (!response.ok) {
    throw new Error(`GitHub answered ${response.status} while listing pull requests`);
  }
  return parsePulls(await response.json());
}

/** How many of the listed pull requests sit in each state, for the header line. */
export function summarizePulls(
  rows: PullRequestRow[]
): Record<PullRequestRow["state"], number> {
  const counts: Record<PullRequestRow["state"], number> = {
    open: 0,
    merged: 0,
    closed: 0,
  };
  for (const row of rows) counts[row.state] += 1;
  return counts;
}

/**
 * "3h ago" for a pull-request row. Coarse on purpose — the panel is a
 * glance, not a log. An unparseable timestamp reads as nothing rather
 * than as a guess.
 */
export function relativeTime(iso: string, now: Date = new Date()): string {
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return "";
  const seconds = Math.floor((now.getTime() - then) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

/**
 * The repository facts the side panel shows.
 *
 * One public read: the pull-request list of this repo, straight from the
 * GitHub API. No token, no server hop — the repo is public, and the panel
 * says so honestly when GitHub cannot be reached instead of inventing rows.
 */

export const GITHUB_REPO = "nttare0/Load-Bearing.";

// GitHub asks every client to identify itself; a server-side fetch that
// omits this is the one that gets the mystery 403.
const GITHUB_HEADERS = {
  Accept: "application/vnd.github+json",
  "User-Agent": "load-bearing-side-panel",
};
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
    { headers: GITHUB_HEADERS }
  );
  if (!response.ok) {
    throw new Error(`GitHub answered ${response.status} while listing pull requests`);
  }
  return parsePulls(await response.json());
}

export interface PullTotals {
  open: number;
  merged: number;
}

/**
 * The repository's true pull-request totals, from GitHub's search index.
 *
 * The list endpoint cannot answer this — it pages, and eight rows are a
 * sample, not a census. Counting the sample and labelling it a total
 * would be invented data, so the header line either carries these real
 * totals or does not appear at all. Throws when GitHub will not answer;
 * the caller decides the list is still worth showing without counts.
 */
export async function fetchPullTotals(
  fetchFn: typeof fetch = fetch
): Promise<PullTotals> {
  const total = async (qualifier: string): Promise<number> => {
    const q = encodeURIComponent(`repo:${GITHUB_REPO} is:pr ${qualifier}`);
    const response = await fetchFn(
      `https://api.github.com/search/issues?q=${q}&per_page=1`,
      { headers: GITHUB_HEADERS }
    );
    if (!response.ok) {
      throw new Error(`GitHub answered ${response.status} while counting pull requests`);
    }
    const body: unknown = await response.json();
    const count = isRecord(body) ? body.total_count : undefined;
    if (typeof count !== "number") {
      throw new Error("GitHub answered without a total_count while counting pull requests");
    }
    return count;
  };
  const [open, merged] = await Promise.all([total("is:open"), total("is:merged")]);
  return { open, merged };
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

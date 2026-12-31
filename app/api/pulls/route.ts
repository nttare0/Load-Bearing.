import { fetchPullTotals, fetchPulls, type PullTotals } from "@/lib/github";

/**
 * The side panel's pull-request list, fetched server-side.
 *
 * The browser-direct fetch this replaced failed in the wild ("Couldn't
 * reach GitHub") — corporate networks, rate limits per client IP, and
 * trailing-dot repo names all conspire against it. One server hop fixes
 * the class of problem: Vercel's fetch carries a proper User-Agent, and
 * the CDN cache (`s-maxage`) means GitHub sees at most one request a
 * minute no matter how many tabs the panel is open in.
 *
 * Failure is a 502 with a sentence, never an empty list dressed as truth.
 */
export async function GET() {
  try {
    const pulls = await fetchPulls();
    // The header counts are real repository totals or they are absent:
    // the eight listed rows are a sample, and counting them would invent
    // a total. A failed count never takes the list down with it.
    let counts: PullTotals | null = null;
    try {
      counts = await fetchPullTotals();
    } catch {
      counts = null;
    }
    return Response.json(
      {
        pulls,
        counts,
        fetchedAt: new Date().toISOString(),
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120",
        },
      }
    );
  } catch {
    return Response.json(
      { error: "GitHub could not be reached to list pull requests." },
      { status: 502 }
    );
  }
}

import type { Metadata } from "next";
import Link from "next/link";

import { Newsletter } from "@/components/blog/newsletter";
import { PostGrid } from "@/components/blog/post-card";
import { ArenaNav, CategoryNav } from "@/components/leaderboard/arena-nav";
import { ArenaTabs } from "@/components/leaderboard/arena-tabs";
import { Callouts } from "@/components/leaderboard/callouts";
import { FrontierChart } from "@/components/leaderboard/frontier";
import { TopChart } from "@/components/leaderboard/top-chart";
import { PageShell } from "@/components/site/page-shell";
import { SnapshotNotice } from "@/components/site/snapshot-notice";
import { formatCount, formatDate, formatScore, modelLabel } from "@/lib/arena/format";
import { ARENAS, ARENA_GROUPS, arenaTitle, requireArena, type Arena } from "@/lib/arena/leaderboard";
import { postsWithCovers, sortedPosts } from "@/lib/arena/posts";
import { requireSnapshot } from "@/lib/arena/snapshots";
import { pageMetadata } from "@/lib/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Leaderboards",
  description:
    "Community-driven leaderboards for chat, code, image, video and agent models. Every arena, with the figures the source published in November 2026.",
  path: "/leaderboard",
  kicker: "Leaderboards",
});

export default function LeaderboardIndexPage() {
  const totals = ARENAS.reduce(
    (sum, arena) => {
      const snapshot = requireSnapshot(arena.path);
      return { metric: sum.metric + snapshot.metric, models: sum.models + snapshot.models };
    },
    { metric: 0, models: 0 }
  );

  const text = requireArena("chat/text");
  const textSnapshot = requireSnapshot(text.path);
  const latest = postsWithCovers(sortedPosts().slice(0, 3));

  return (
    <PageShell>
      <div className="page-wrap py-8 md:py-12">
        <header>
          <h1 className="font-display text-3xl sm:text-4xl md:text-5xl">Leaderboards</h1>
          <p className="mt-3 max-w-2xl text-lg text-ink-2">
            Every arena, ranked by the people who use it. Thirteen leaderboards, each with its own categories.
          </p>
          <SnapshotNotice className="mt-4 max-w-3xl" />

          <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:max-w-2xl">
            <Stat label="Arenas" value={formatCount(ARENAS.length)} />
            <Stat label="Votes and sessions" value={formatCount(totals.metric)} />
            <Stat label="Model entries" value={formatCount(totals.models)} />
          </dl>
          <p className="mt-2 text-xs text-ink-3">
            Model entries counts a model once per arena it appears in, so the same model can be counted more than once.
          </p>
          <ArenaNav className="mt-6" />
        </header>

        {ARENA_GROUPS.map((group) => (
          <section key={group.id} aria-labelledby={`group-${group.id}`} className="mt-12">
            <h2 id={`group-${group.id}`} className="text-xl font-semibold">
              {group.label}
            </h2>
            <p className="mt-1 text-sm text-ink-2">{group.blurb}</p>
            <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {ARENAS.filter((arena) => arena.group === group.id).map((arena) => (
                <ArenaCard key={arena.path} arena={arena} />
              ))}
            </ul>
          </section>
        ))}

        <section aria-labelledby="featured" className="mt-14">
          <p className="text-xs font-semibold tracking-wide text-ink-3 uppercase">Featured</p>
          <h2 id="featured" className="font-display mt-1 text-2xl sm:text-3xl">
            {text.title}
          </h2>
          <p className="mt-2 max-w-2xl text-ink-2">{text.question}</p>
          <p className="mt-2 text-sm text-ink-3">
            Updated {formatDate(textSnapshot.updated)} ·{" "}
            <span className="num">
              {formatCount(textSnapshot.metric)} {text.metricLabel}
            </span>{" "}
            · <span className="num">{textSnapshot.models} models</span>
          </p>

          <div className="mt-6">
            <Callouts callouts={textSnapshot.callouts} />
          </div>

          <h3 id="featured-top" className="mt-10 text-lg font-semibold">
            Top {textSnapshot.rows.length} by {text.scoreLabel.toLowerCase()}
          </h3>
          <div className="mt-4 max-w-4xl">
            <TopChart arena={text} rows={textSnapshot.rows} labelledBy="featured-top" />
          </div>

          <h3 id="featured-ranking" className="mt-10 text-lg font-semibold">
            Ranking
          </h3>
          <div className="mt-4 max-w-4xl">
            <ArenaTabs arena={text} rows={textSnapshot.rows} labelledBy="featured-ranking" />
          </div>

          <h3 id="featured-frontier" className="mt-10 text-lg font-semibold">
            Cost frontier
          </h3>
          <div className="mt-4 max-w-4xl">
            <FrontierChart arena={text} points={textSnapshot.frontier} />
          </div>
          <p className="mt-3 text-sm text-ink-3">
            <Link href={`/leaderboard/${text.path}`} className="text-ink underline underline-offset-4">
              Open the full {text.title} page
            </Link>
          </p>
        </section>

        <section aria-labelledby="categories" className="mt-14">
          <h2 id="categories" className="text-xl font-semibold">
            Category views
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-ink-2">
            Arenas with categories split their ranking by the kind of prompt. Each category has its own URL.
          </p>
          {ARENAS.filter((arena) => arena.categories.length > 0).map((arena) => (
            <div key={arena.path} className="mt-8">
              <h3 className="text-base font-semibold">
                <Link href={`/leaderboard/${arena.path}`} className="hover:underline hover:underline-offset-4">
                  {arenaTitle(arena)}
                </Link>
              </h3>
              <div className="mt-3">
                <CategoryNav arena={arena} />
              </div>
            </div>
          ))}
        </section>

        <section aria-labelledby="latest" className="mt-14">
          <h2 id="latest" className="text-xl font-semibold">
            Latest from the blog
          </h2>
          <div className="mt-4">
            <PostGrid posts={latest} />
          </div>
          <p className="mt-4 text-sm">
            <Link href="/blog" className="text-ink underline underline-offset-4">
              Read the blog
            </Link>
          </p>
        </section>

        <div className="mt-14">
          <Newsletter />
        </div>
      </div>
    </PageShell>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-line bg-surface p-4">
      <dt className="text-xs font-semibold tracking-wide text-ink-3 uppercase">{label}</dt>
      <dd className="num mt-1 text-2xl font-semibold">{value}</dd>
    </div>
  );
}

function ArenaCard({ arena }: { arena: Arena }) {
  const snapshot = requireSnapshot(arena.path);

  return (
    <li className="flex flex-col rounded-lg border border-line bg-surface p-4">
      <h3 className="font-display text-lg">
        <Link href={`/leaderboard/${arena.path}`} className="hover:underline hover:underline-offset-4">
          {arenaTitle(arena)}
        </Link>
      </h3>
      <p className="mt-1 text-sm text-ink-2">{arena.question}</p>
      <ol className="mt-3 flex-1 space-y-1 text-sm">
        {snapshot.rows.slice(0, 3).map((row) => (
          <li key={`${row[0]}-${row[1]}-${row[2]}`} className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 truncate">
              <span className="num text-ink-3">{row[0]}. </span>
              {modelLabel(row[1], row[2])}
            </span>
            <span className="num shrink-0 font-medium">{formatScore(row[3])}</span>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-xs text-ink-3">
        {formatDate(snapshot.updated)} · <span className="num">{formatCount(snapshot.metric)}</span> {arena.metricLabel} ·{" "}
        <span className="num">{snapshot.models}</span> models
      </p>
    </li>
  );
}

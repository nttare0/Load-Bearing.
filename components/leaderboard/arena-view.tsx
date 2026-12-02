import { ArrowUpRight } from "lucide-react";

import { ArenaNav, CategoryNav } from "@/components/leaderboard/arena-nav";
import { ArenaTabs } from "@/components/leaderboard/arena-tabs";
import { Callouts } from "@/components/leaderboard/callouts";
import { FrontierChart, FrontierTable } from "@/components/leaderboard/frontier";
import { TopChart } from "@/components/leaderboard/top-chart";
import { Breadcrumbs, type Crumb } from "@/components/site/breadcrumbs";
import { PageShell } from "@/components/site/page-shell";
import { SnapshotNotice } from "@/components/site/snapshot-notice";
import { formatCount, formatDate } from "@/lib/arena/format";
import { ARENA_GROUPS, arenaTitle, categoryPath, type Arena, type Category } from "@/lib/arena/leaderboard";
import type { Snapshot } from "@/lib/arena/snapshots";
import { SOURCE_URL } from "@/lib/site";

/**
 * One leaderboard page: an arena, or one of its category views.
 *
 * A category view shows the arena's overall snapshot under a notice, because
 * the category rankings themselves were not captured — the page says so rather
 * than presenting the overall numbers as the category's.
 */
export function ArenaView({ arena, category, snapshot }: { arena: Arena; category?: Category; snapshot: Snapshot }) {
  const group = ARENA_GROUPS.find((entry) => entry.id === arena.group);
  const sourcePath = category ? `/leaderboard/${categoryPath(arena, category)}` : `/leaderboard/${arena.path}`;
  const updated = formatDate(snapshot.updated);

  const crumbs: Crumb[] = [
    { href: "/leaderboard", label: "Leaderboards" },
    { href: `/leaderboard/${arena.path}`, label: arena.title },
  ];
  if (category) crumbs.push({ label: category.title });

  return (
    <PageShell>
      <div className="page-wrap py-8 md:py-12">
        <Breadcrumbs items={crumbs} />
        <ArenaNav current={arena.path} className="mt-4" />

        <header className="mt-6">
          <p className="text-xs font-semibold tracking-wide text-ink-3 uppercase">{group?.label}</p>
          <h1 className="font-display mt-2 text-3xl sm:text-4xl">
            {category ? `${arena.title} · ${category.title}` : arenaTitle(arena)}
          </h1>
          <p className="mt-2 max-w-2xl text-lg text-ink-2">{category ? category.blurb : arena.question}</p>

          <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-sm text-ink-3">
            <div className="flex gap-1.5">
              <dt>Updated</dt>
              <dd className="text-ink-2">{updated}</dd>
            </div>
            <div className="flex gap-1.5">
              <dt className="sr-only">Activity</dt>
              <dd className="num text-ink-2">
                {formatCount(snapshot.metric)} {arena.metricLabel}
              </dd>
            </div>
            <div className="flex gap-1.5">
              <dt className="sr-only">Models</dt>
              <dd className="num text-ink-2">{snapshot.models} models</dd>
            </div>
          </dl>

          <SnapshotNotice updated={updated} sourcePath={sourcePath} className="mt-4 max-w-3xl" />
        </header>

        {category ? (
          <p role="note" className="mt-6 max-w-3xl rounded-lg border border-line bg-highlight-soft px-3 py-2 text-sm text-ink">
            This clone did not capture the {category.title} ranking. The overall {arena.title} snapshot is shown below.{" "}
            <a
              href={`${SOURCE_URL}${sourcePath}`}
              className="inline-flex items-center gap-0.5 underline underline-offset-4"
              rel="noopener noreferrer"
              target="_blank"
            >
              See the category on arena.ai
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </a>
          </p>
        ) : null}

        <section aria-labelledby="highlights" className="mt-10">
          <h2 id="highlights" className="text-xl font-semibold">
            Highlights
          </h2>
          <div className="mt-4">
            <Callouts callouts={snapshot.callouts} />
          </div>
        </section>

        <section aria-labelledby="top" className="mt-12">
          <h2 id="top" className="text-xl font-semibold">
            Top {snapshot.rows.length} by {arena.scoreLabel.toLowerCase()}
          </h2>
          <div className="mt-4">
            <TopChart arena={arena} rows={snapshot.rows} labelledBy="top" />
          </div>
        </section>

        <section aria-labelledby="ranking" className="mt-12">
          <h2 id="ranking" className="text-xl font-semibold">
            Ranking
          </h2>
          <div className="mt-4">
            <ArenaTabs arena={arena} rows={snapshot.rows} labelledBy="ranking" />
          </div>
          <p className="mt-3 text-sm text-ink-3">
            Showing the top {snapshot.rows.length} of {snapshot.models} models in this snapshot.{" "}
            <a
              href={`${SOURCE_URL}/leaderboard/${arena.path}`}
              className="inline-flex items-center gap-0.5 text-ink underline underline-offset-4"
              rel="noopener noreferrer"
              target="_blank"
            >
              View all on arena.ai
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </a>
          </p>
        </section>

        <section aria-labelledby="frontier" className="mt-12">
          <h2 id="frontier" className="text-xl font-semibold">
            Cost frontier
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-ink-2">
            Which models give the most for the least: {arena.scoreLabel.toLowerCase()} against {arena.costLabel.toLowerCase()}.
          </p>
          <div className="mt-4 max-w-4xl">
            <FrontierChart arena={arena} points={snapshot.frontier} />
          </div>
          <h3 id="frontier-table" className="mt-8 text-base font-semibold">
            On the frontier
          </h3>
          <div className="mt-3 max-w-2xl">
            <FrontierTable arena={arena} points={snapshot.frontier} labelledBy="frontier-table" />
          </div>
          {snapshot.notPlotted > 0 ? (
            <p className="mt-3 text-sm text-ink-3">
              {snapshot.notPlotted} models on this leaderboard had too little cost data to plot.
            </p>
          ) : null}
        </section>

        <section aria-labelledby="plots" className="mt-12">
          <h2 id="plots" className="text-xl font-semibold">
            Default leaderboard plots
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-ink-2">
            The source also plots win fraction, average win rate, battle count and confidence intervals for every model. This
            clone does not reproduce those plots; they are on the{" "}
            <a
              href={`${SOURCE_URL}/leaderboard/${arena.path}`}
              className="inline-flex items-center gap-0.5 text-ink underline underline-offset-4"
              rel="noopener noreferrer"
              target="_blank"
            >
              source page
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </a>
            .
          </p>
        </section>

        {arena.categories.length > 0 ? (
          <section aria-labelledby="categories" className="mt-12">
            <h2 id="categories" className="text-xl font-semibold">
              Categories
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-ink-2">
              {arena.categories.length} category views split this arena by the kind of prompt. Each has its own URL.
            </p>
            <div className="mt-4">
              <CategoryNav arena={arena} current={category?.slug} />
            </div>
          </section>
        ) : null}
      </div>
    </PageShell>
  );
}

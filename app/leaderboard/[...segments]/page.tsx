import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ArenaView } from "@/components/leaderboard/arena-view";
import { formatCount, formatDate } from "@/lib/arena/format";
import { arenaTitle, categoryPath, leaderboardPaths, resolveLeaderboard } from "@/lib/arena/leaderboard";
import { requireSnapshot } from "@/lib/arena/snapshots";
import { pageMetadata } from "@/lib/metadata";

/**
 * Every arena page and every category view, from one component. The path list
 * is fixed by the data, so an unknown path is a 404 without running the page.
 */
export const dynamicParams = false;

export function generateStaticParams() {
  return leaderboardPaths()
    .filter((path) => path !== "leaderboard")
    .map((path) => ({ segments: path.split("/") }));
}

type Params = Promise<{ segments: string[] }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { segments } = await params;
  const resolved = resolveLeaderboard(segments);
  if (!resolved) return {};

  const { arena, category } = resolved;
  const snapshot = requireSnapshot(arena.path);
  const stats = `${formatCount(snapshot.metric)} ${arena.metricLabel} across ${snapshot.models} models, updated ${formatDate(snapshot.updated)}.`;

  return pageMetadata({
    title: category ? `${category.title} — ${arena.title}` : arenaTitle(arena),
    description: category ? `${category.blurb} ${arena.title} snapshot: ${stats}` : `${arena.question} ${stats}`,
    path: category ? `/leaderboard/${categoryPath(arena, category)}` : `/leaderboard/${arena.path}`,
    kicker: category ? arena.title : "Leaderboards",
  });
}

export default async function LeaderboardPage({ params }: { params: Params }) {
  const { segments } = await params;
  const resolved = resolveLeaderboard(segments);
  if (!resolved) notFound();

  return <ArenaView arena={resolved.arena} category={resolved.category} snapshot={requireSnapshot(resolved.arena.path)} />;
}

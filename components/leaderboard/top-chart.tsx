import { formatScore, labOf, modelLabel } from "@/lib/arena/format";
import type { Arena } from "@/lib/arena/leaderboard";
import type { Row } from "@/lib/arena/snapshots";

/**
 * The top fifteen as a bar chart.
 *
 * Scores in a leaderboard sit close together — 1,493 to 1,527 in the Text
 * Arena — so bars that start at zero would all look the same. The bars here
 * run from a baseline just below the lowest score to the highest, and the
 * caption says so, because a truncated axis is only honest when it is labelled.
 */
export function TopChart({ arena, rows, labelledBy }: { arena: Arena; rows: Row[]; labelledBy: string }) {
  const scores = rows.map((row) => row[3]);
  const high = Math.max(...scores);
  const low = Math.min(...scores);
  const span = Math.max(high - low, 1);
  const floor = Math.floor((low - span * 0.6) / 10) * 10;

  return (
    <figure aria-labelledby={labelledBy}>
      <ol className="space-y-2.5">
        {rows.map((row) => {
          const width = ((row[3] - floor) / (high - floor)) * 100;
          const lab = labOf(row[1]);
          return (
            <li
              key={`${row[0]}-${row[1]}-${row[2]}`}
              className="grid grid-cols-[2rem_minmax(0,1fr)_4rem] items-center gap-x-3 gap-y-1 sm:grid-cols-[2rem_16rem_minmax(0,1fr)_4rem]"
            >
              <span className="num text-sm text-ink-3">{row[0]}</span>
              <span className="min-w-0 truncate text-sm font-medium" title={modelLabel(row[1], row[2])}>
                {modelLabel(row[1], row[2])}
                {lab ? <span className="font-normal text-ink-3"> · {lab}</span> : null}
              </span>
              <span className="num text-right text-sm font-medium sm:col-start-4">{formatScore(row[3])}</span>
              <span className="col-span-3 pl-9 sm:col-span-1 sm:col-start-3 sm:pl-0">
                <span className="block h-2.5 rounded-sm bg-ink" style={{ width: `${width.toFixed(1)}%` }} />
              </span>
            </li>
          );
        })}
      </ol>
      <figcaption className="mt-4 text-xs text-ink-3">
        Bars run from {formatScore(floor)} to {formatScore(high)} on the {arena.scoreLabel.toLowerCase()} scale. The axis does
        not start at zero.
      </figcaption>
    </figure>
  );
}

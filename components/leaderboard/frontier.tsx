import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatCost, formatScore, modelLabel } from "@/lib/arena/format";
import type { Arena } from "@/lib/arena/leaderboard";
import type { FrontierPoint } from "@/lib/arena/snapshots";

const WIDTH = 720;
const HEIGHT = 420;
const PAD = { top: 24, right: 28, bottom: 60, left: 68 };

/** Powers of ten: the only cost ticks the chart uses, as on the source. */
const COST_TICKS = [0.001, 0.01, 0.1, 1, 10, 100, 1000];

/** The powers of ten inside the axis, so the labels read $0.01, $0.10. Falls back to the data's own ends. */
function costTicks(xLo: number, xHi: number, min: number, max: number): number[] {
  const ticks = COST_TICKS.filter((value) => Math.log10(value) >= xLo && Math.log10(value) <= xHi);
  if (ticks.length >= 2) return ticks;
  return min === max ? [min] : [min, max];
}

/** Enough decimals that a small tick never reads "$0.00". */
function formatTick(value: number): string {
  if (value >= 1) return `$${value.toFixed(0)}`;
  if (value >= 0.01) return `$${value.toFixed(2)}`;
  return `$${value.toFixed(3)}`;
}

/**
 * The cost frontier: score against median cost, on a logarithmic cost axis.
 *
 * Every point is a model on the frontier — no other model in the snapshot
 * scores higher for the same or lower cost — so the points form a rising line.
 * The chart is drawn as inline SVG because it is a handful of circles and a
 * polyline; the table after it carries the same numbers for anyone who cannot
 * read the chart.
 */
export function FrontierChart({ arena, points }: { arena: Arena; points: FrontierPoint[] }) {
  const costs = points.map((point) => point[3]);
  const scores = points.map((point) => point[2]);
  const minCost = Math.min(...costs);
  const maxCost = Math.max(...costs);
  const minScore = Math.min(...scores);
  const maxScore = Math.max(...scores);

  // Pad both axes so points never sit on the frame.
  const xLo = Math.log10(minCost) - 0.1;
  const xHi = Math.log10(maxCost) + 0.1;
  const ySpan = Math.max(maxScore - minScore, 1);
  const yLo = minScore - ySpan * 0.18;
  const yHi = maxScore + ySpan * 0.12;

  const plotW = WIDTH - PAD.left - PAD.right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const x = (cost: number) => PAD.left + ((Math.log10(cost) - xLo) / (xHi - xLo)) * plotW;
  const y = (score: number) => PAD.top + (1 - (score - yLo) / (yHi - yLo)) * plotH;

  const sorted = [...points].sort((a, b) => a[3] - b[3]);
  const line = sorted.map((point, index) => `${index === 0 ? "M" : "L"}${x(point[3]).toFixed(1)},${y(point[2]).toFixed(1)}`).join(" ");

  const xTicks = costTicks(xLo, xHi, minCost, maxCost);
  // The lowest, middle and highest score, rounded and de-duplicated.
  const yTicks = [...new Set([minScore, (minScore + maxScore) / 2, maxScore].map((value) => Math.round(value)))];

  // Name the leader and the cheapest model; more labels than that overlap.
  const leader = points.reduce((best, point) => (point[2] > best[2] ? point : best), points[0]);
  const cheapest = points.reduce((best, point) => (point[3] < best[3] ? point : best), points[0]);
  const labelled = new Set([leader, cheapest].map((point) => `${point[0]}|${point[1]}`));

  return (
    <figure>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-labelledby="frontier-title frontier-desc"
        className="h-auto w-full rounded-lg border border-line bg-surface"
      >
        {/* A <title> must hold one string, even in SVG: React rejects several children. */}
        <title id="frontier-title">{`${arena.title}: ${arena.scoreLabel.toLowerCase()} against ${arena.costLabel.toLowerCase()}`}</title>
        <desc id="frontier-desc">
          {points.length} models on the cost frontier. The cheapest is {modelLabel(cheapest[0], cheapest[1])} at{" "}
          {formatCost(cheapest[3])} and {formatScore(cheapest[2])}; the highest scoring is {modelLabel(leader[0], leader[1])} at{" "}
          {formatCost(leader[3])} and {formatScore(leader[2])}. The table below lists every point.
        </desc>

        {yTicks.map((tick) => (
          <g key={`y-${tick}`}>
            <line x1={PAD.left} x2={WIDTH - PAD.right} y1={y(tick)} y2={y(tick)} stroke="var(--line)" strokeWidth="1" />
            <text x={PAD.left - 10} y={y(tick) + 4} textAnchor="end" fontSize="13" fill="var(--ink-3)">
              {formatScore(tick)}
            </text>
          </g>
        ))}

        {xTicks.map((tick) => (
          <g key={`x-${tick}`}>
            <line x1={x(tick)} x2={x(tick)} y1={PAD.top} y2={HEIGHT - PAD.bottom} stroke="var(--line)" strokeWidth="1" />
            <text x={x(tick)} y={HEIGHT - PAD.bottom + 20} textAnchor="middle" fontSize="13" fill="var(--ink-3)">
              {formatTick(tick)}
            </text>
          </g>
        ))}

        <text x={PAD.left + plotW / 2} y={HEIGHT - 14} textAnchor="middle" fontSize="13" fill="var(--ink-2)">
          {arena.costLabel} — log scale
        </text>
        <text
          x={16}
          y={PAD.top + plotH / 2}
          textAnchor="middle"
          fontSize="13"
          fill="var(--ink-2)"
          transform={`rotate(-90 16 ${PAD.top + plotH / 2})`}
        >
          {arena.scoreLabel}
        </text>

        <path d={line} fill="none" stroke="var(--line-strong)" strokeWidth="1.5" />

        {points.map((point) => {
          const name = modelLabel(point[0], point[1]);
          const key = `${point[0]}|${point[1]}`;
          const showLabel = labelled.has(key);
          const nearRight = x(point[3]) > WIDTH - PAD.right - 140;
          return (
            <g key={key}>
              <circle cx={x(point[3])} cy={y(point[2])} r="6" fill="var(--ink)" stroke="var(--surface)" strokeWidth="2">
                <title>{`${name}: ${formatScore(point[2])}, ${formatCost(point[3])}`}</title>
              </circle>
              {showLabel ? (
                <text
                  x={x(point[3]) + (nearRight ? -10 : 10)}
                  y={y(point[2]) - 10}
                  textAnchor={nearRight ? "end" : "start"}
                  fontSize="13"
                  fontWeight="600"
                  fill="var(--ink)"
                >
                  {name}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-3 text-xs text-ink-3">
        Each point is a model on the frontier: in this snapshot no other model scores higher for the same or lower cost. Cost
        is plotted on a logarithmic scale.
      </figcaption>
    </figure>
  );
}

/** The same points as a table, so the chart is never the only way to read them. */
export function FrontierTable({ arena, points, labelledBy }: { arena: Arena; points: FrontierPoint[]; labelledBy: string }) {
  const sorted = [...points].sort((a, b) => b[2] - a[2]);

  return (
    <div role="region" aria-labelledby={labelledBy} tabIndex={0} className="rounded-lg border border-line bg-surface">
      <Table className="rank-table">
        <TableCaption className="sr-only">Models on the {arena.title} cost frontier, highest score first.</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead scope="col">Model</TableHead>
            <TableHead scope="col" className="text-right">
              {arena.scoreLabel}
            </TableHead>
            <TableHead scope="col" className="text-right">
              {arena.costLabel}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sorted.map((point) => (
            <TableRow key={`${point[0]}-${point[1]}`}>
              <TableCell data-label="Model" className="font-medium">
                {modelLabel(point[0], point[1])}
              </TableCell>
              <TableCell data-label={arena.scoreLabel} className="num text-right font-medium">
                {formatScore(point[2])}
              </TableCell>
              <TableCell data-label={arena.costLabel} className="num text-right">
                {formatCost(point[3])}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

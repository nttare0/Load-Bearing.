import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatCost, formatMinutes, formatScore, labOf, modelLabel } from "@/lib/arena/format";
import type { Arena } from "@/lib/arena/leaderboard";
import type { Row } from "@/lib/arena/snapshots";

/**
 * The ranking table.
 *
 * A real table on wide screens. Below 768px the stylesheet turns each row into
 * a stack of labelled values (see `.rank-table` in globals.css), so nothing is
 * hidden and nothing scrolls sideways. The wrapper is a labelled region that
 * can be focused, which is what a keyboard user needs to reach a scrolling
 * table.
 */
export function RankingTable({
  arena,
  rows,
  caption,
  labelledBy,
}: {
  arena: Arena;
  rows: Row[];
  caption: string;
  labelledBy: string;
}) {
  const showTime = arena.path === "agent";

  return (
    <div role="region" aria-labelledby={labelledBy} tabIndex={0} className="rounded-lg border border-line bg-surface">
      <Table className="rank-table">
        <TableCaption className="sr-only">{caption}</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead scope="col" className="w-12">
              #
            </TableHead>
            <TableHead scope="col">Lab</TableHead>
            <TableHead scope="col">Model</TableHead>
            <TableHead scope="col" className="text-right">
              {arena.scoreLabel}
            </TableHead>
            <TableHead scope="col" className="text-right">
              {arena.costLabel}
            </TableHead>
            {showTime ? (
              <TableHead scope="col" className="text-right">
                Time per task (P50)
              </TableHead>
            ) : null}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={`${row[0]}-${row[1]}-${row[2]}`}>
              <TableCell data-label="Rank" className="num text-ink-3">
                {row[0]}
              </TableCell>
              <TableCell data-label="Lab" className="text-ink-2">
                {labOf(row[1]) ?? "—"}
              </TableCell>
              <TableCell data-label="Model" className="font-medium">
                {modelLabel(row[1], row[2])}
                {row[6] ? (
                  <Badge variant="outline" className="ml-2 align-middle">
                    {row[6]}
                  </Badge>
                ) : null}
              </TableCell>
              <TableCell data-label={arena.scoreLabel} className="num text-right font-medium">
                {formatScore(row[3])}
              </TableCell>
              <TableCell data-label={arena.costLabel} className="num text-right">
                {formatCost(row[4])}
              </TableCell>
              {showTime ? (
                <TableCell data-label="Time per task (P50)" className="num text-right">
                  {row[5] === undefined ? "—" : formatMinutes(row[5])}
                </TableCell>
              ) : null}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export type LabSummary = { lab: string; models: number; best: number; averageCost: number | null };

/**
 * The labs behind the listed models, with how many of them are in the list and
 * their best score. Computed from the rows, so it never claims more than the
 * snapshot holds.
 */
export function summariseLabs(rows: Row[]): LabSummary[] {
  const byLab = new Map<string, { models: number; best: number; costs: number[] }>();

  for (const row of rows) {
    const lab = labOf(row[1]) ?? "Other";
    const entry = byLab.get(lab) ?? { models: 0, best: 0, costs: [] };
    entry.models += 1;
    entry.best = Math.max(entry.best, row[3]);
    if (row[4] !== null) entry.costs.push(row[4]);
    byLab.set(lab, entry);
  }

  return [...byLab.entries()]
    .map(([lab, entry]) => ({
      lab,
      models: entry.models,
      best: entry.best,
      averageCost: entry.costs.length ? entry.costs.reduce((sum, cost) => sum + cost, 0) / entry.costs.length : null,
    }))
    .sort((a, b) => b.best - a.best || b.models - a.models || a.lab.localeCompare(b.lab));
}

export function LabTable({ labs, caption, labelledBy }: { labs: LabSummary[]; caption: string; labelledBy: string }) {
  return (
    <div role="region" aria-labelledby={labelledBy} tabIndex={0} className="rounded-lg border border-line bg-surface">
      <Table className="rank-table">
        <TableCaption className="sr-only">{caption}</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead scope="col">Lab</TableHead>
            <TableHead scope="col" className="text-right">
              Models listed
            </TableHead>
            <TableHead scope="col" className="text-right">
              Best score
            </TableHead>
            <TableHead scope="col" className="text-right">
              Average listed cost
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {labs.map((lab) => (
            <TableRow key={lab.lab}>
              <TableCell data-label="Lab" className="font-medium">
                {lab.lab}
              </TableCell>
              <TableCell data-label="Models listed" className="num text-right">
                {lab.models}
              </TableCell>
              <TableCell data-label="Best score" className="num text-right font-medium">
                {formatScore(lab.best)}
              </TableCell>
              <TableCell data-label="Average listed cost" className="num text-right">
                {formatCost(lab.averageCost)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

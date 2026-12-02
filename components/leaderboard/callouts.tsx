import type { Callout } from "@/lib/arena/snapshots";

/** The three models the source highlights: the leader, a cheaper near-leader, and the efficient pick. */
export function Callouts({ callouts }: { callouts: Callout[] }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {callouts.map((callout) => (
        <li key={`${callout.kind}-${callout.model}`} className="rounded-lg border border-line bg-surface p-4">
          <p className="text-xs font-semibold tracking-wide text-ink-3 uppercase">{callout.kind}</p>
          <p className="font-display mt-1 text-lg text-ink">{callout.model}</p>
          <p className="mt-1 text-sm text-ink-2">{callout.note}</p>
        </li>
      ))}
    </ul>
  );
}

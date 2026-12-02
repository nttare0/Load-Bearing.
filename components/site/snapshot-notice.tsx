import { ArrowUpRight } from "lucide-react";

import { SOURCE_URL } from "@/lib/site";
import { cn } from "@/lib/utils";

/**
 * The line every page that shows captured figures carries: these are a dated
 * snapshot, not a live feed, and the source has the current numbers.
 */
export function SnapshotNotice({
  updated,
  sourcePath,
  className,
}: {
  /** The date the source showed for these figures. */
  updated?: string;
  /** Path on the source site, e.g. "/leaderboard/chat/text". */
  sourcePath?: string;
  className?: string;
}) {
  return (
    <p className={cn("rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink-3", className)}>
      <span className="mr-2 inline-block rounded-sm bg-highlight px-1.5 py-0.5 text-xs font-semibold text-on-highlight">
        Snapshot
      </span>
      {updated ? `Figures as the source published them on ${updated}. ` : "Captured figures. "}
      They do not update.{" "}
      {sourcePath ? (
        <a
          href={`${SOURCE_URL}${sourcePath}`}
          className="inline-flex items-center gap-0.5 text-ink underline underline-offset-4"
          rel="noopener noreferrer"
          target="_blank"
        >
          Current figures on arena.ai
          <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </a>
      ) : null}
    </p>
  );
}

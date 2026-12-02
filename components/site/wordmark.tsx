import Link from "next/link";

import { cn } from "@/lib/utils";

/**
 * The wordmark: the mark plus the name in Plex Serif.
 *
 * The mark is this clone's own drawing — two bars, one picked out in yellow —
 * not Arena's logo.
 */
export function Wordmark({ className, showName = true }: { className?: string; showName?: boolean }) {
  return (
    <Link
      href="/"
      className={cn("inline-flex items-center gap-2 rounded-md py-1 pr-1 text-ink", className)}
      aria-label="Arena — home"
    >
      <svg width="26" height="26" viewBox="0 0 100 100" aria-hidden="true" className="shrink-0">
        <rect width="100" height="100" rx="22" fill="#141413" />
        <rect x="22" y="46" width="20" height="30" rx="5" fill="#f7f5f0" />
        <rect x="58" y="24" width="20" height="52" rx="5" fill="#f5c518" />
      </svg>
      {showName ? <span className="wordmark text-xl">Arena</span> : null}
    </Link>
  );
}

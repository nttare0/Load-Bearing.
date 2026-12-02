import Link from "next/link";

import { ARENAS, type Arena } from "@/lib/arena/leaderboard";
import { cn } from "@/lib/utils";

/** Every arena, as a strip that scrolls sideways on a narrow screen. */
export function ArenaNav({ current, className }: { current?: string; className?: string }) {
  return (
    <nav aria-label="Arenas" className={cn("scroll-strip", className)}>
      {ARENAS.map((arena) => {
        const active = arena.path === current;
        return (
          <Link
            key={arena.path}
            href={`/leaderboard/${arena.path}`}
            aria-current={active ? "page" : undefined}
            className={cn(
              "rounded-full border px-3 py-1.5 text-sm transition-colors",
              active ? "border-ink bg-ink text-primary-foreground" : "border-line bg-surface text-ink-2 hover:bg-surface-2 hover:text-ink"
            )}
          >
            {arena.shortTitle}
          </Link>
        );
      })}
    </nav>
  );
}

/** An arena's category views. */
export function CategoryNav({ arena, current }: { arena: Arena; current?: string }) {
  return (
    <nav aria-label={`${arena.title} categories`}>
      <ul className="flex flex-wrap gap-2">
        <li>
          <CategoryLink href={`/leaderboard/${arena.path}`} active={!current} label="Overall" />
        </li>
        {arena.categories.map((category) => (
          <li key={category.slug}>
            <CategoryLink
              href={`/leaderboard/${arena.categoryBase ?? arena.path}/${category.slug}`}
              active={category.slug === current}
              label={category.title}
            />
          </li>
        ))}
      </ul>
    </nav>
  );
}

function CategoryLink({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "inline-block rounded-md border px-2.5 py-1.5 text-sm transition-colors",
        active ? "border-ink bg-highlight-soft font-medium text-ink" : "border-line bg-surface text-ink-2 hover:bg-surface-2 hover:text-ink"
      )}
    >
      {label}
    </Link>
  );
}

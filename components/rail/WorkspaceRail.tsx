"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Archive, ChevronDown, Clock3, Search, X } from "lucide-react";
import { SessionRow } from "@/components/rail/SessionRow";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  groupSessions,
  hasSessionContent,
  searchSessions,
  sessionGroup,
  type SessionListItem,
} from "@/lib/session-list";

const PAGE_SIZE = 30;

/** The left-side session history; list state stays local to this panel. */
export function WorkspaceRail({
  workspaces,
  currentId,
  onSelect,
  onDelete,
  onRename,
  onArchive,
  onRestore,
}: {
  workspaces: SessionListItem[];
  currentId: string | null;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onArchive: (id: string) => void;
  onRestore: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [includeArchived, setIncludeArchived] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  /** Date groups the reader has folded away; everything else starts open. */
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(() => new Set());
  const searchRef = useRef<HTMLInputElement>(null);

  const toggleGroup = (label: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      return next;
    });
  };

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedQuery(query), 180);
    return () => window.clearTimeout(timeout);
  }, [query]);

  useEffect(() => setVisibleCount(PAGE_SIZE), [debouncedQuery, includeArchived]);

  // ⌘K / Ctrl-K jumps to search from anywhere in the workspace; Escape in
  // the box clears it (handled on the input itself).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Empty shells (a new chat nobody typed in) stay out of the list — except
  // the open one, which is where you are. See hasSessionContent.
  const matches = useMemo(
    () =>
      searchSessions(workspaces, debouncedQuery, includeArchived).filter(
        (item) => item.workspace.id === currentId || hasSessionContent(item)
      ),
    [currentId, debouncedQuery, includeArchived, workspaces]
  );
  const groups = useMemo(() => groupSessions(matches.slice(0, visibleCount)), [matches, visibleCount]);
  /** Full per-group totals (the visible slice can be partial once paging kicks in). */
  const groupCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of matches) {
      const label = sessionGroup(item.workspace.updatedAt);
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }
    return counts;
  }, [matches]);
  const archivedMatches = useMemo(
    () =>
      searchSessions(workspaces, debouncedQuery, true).filter(
        (item) => item.workspace.archivedAt && hasSessionContent(item)
      ).length,
    [debouncedQuery, workspaces]
  );

  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        <Search aria-hidden className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
        <Input
          ref={searchRef}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape" && query) setQuery("");
          }}
          placeholder="Search conversations"
          aria-label="Search conversations"
          aria-keyshortcuts="Meta+K"
          className="h-9 pl-9 pr-12 text-sm [&::-webkit-search-cancel-button]:hidden"
        />
        {query ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setQuery("");
              searchRef.current?.focus();
            }}
            className="absolute right-1.5 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-ink-3 transition-colors hover:bg-[var(--to-surface-2)] hover:text-foreground"
          >
            <X aria-hidden className="size-3.5" />
          </button>
        ) : (
          <kbd
            aria-hidden
            className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-[var(--to-border)] bg-[var(--to-surface-2)] px-1 py-px font-sans text-[10px] leading-tight text-ink-3"
          >
            ⌘K
          </kbd>
        )}
      </div>

      <Button
        type="button"
        variant={includeArchived ? "secondary" : "ghost"}
        size="sm"
        aria-pressed={includeArchived}
        onClick={() => setIncludeArchived((value) => !value)}
        className="w-full justify-start gap-2 text-ink-3"
      >
        <Archive aria-hidden className="size-3.5" />
        Include archived
        {archivedMatches > 0 && <span className="ml-auto tabular-nums">{archivedMatches}</span>}
      </Button>

      <div className="flex flex-col">
        <div className="flex shrink-0 items-center justify-between px-3 py-2">
          <h2 className="text-xs font-medium text-ink-2">
            {debouncedQuery.trim() ? "Search results" : "Recent sessions"}
          </h2>
          <span className="text-xs tabular-nums text-ink-3">{matches.length}</span>
        </div>

        <ul aria-label="Conversation history" className="px-1 pb-2">
          {groups.map(({ label, items }) => {
            const groupCollapsed = collapsed.has(label);
            return (
              <li key={label}>
                <h3 className="sticky top-0 z-10 bg-[var(--to-surface)]">
                  <button
                    type="button"
                    aria-expanded={!groupCollapsed}
                    onClick={() => toggleGroup(label)}
                    className="flex w-full items-center gap-1 px-2 py-1.5 text-left text-[0.6875rem] font-medium uppercase tracking-wide text-ink-3 transition-colors hover:text-ink-2"
                  >
                    <ChevronDown
                      aria-hidden
                      className={`size-3 shrink-0 transition-transform ${groupCollapsed ? "-rotate-90" : ""}`}
                    />
                    <span>{label}</span>
                    <span className="ml-auto tabular-nums normal-case tracking-normal">
                      {groupCounts.get(label) ?? items.length}
                    </span>
                  </button>
                </h3>
                {!groupCollapsed && (
                  <ul>
                    {items.map((item) => (
                      <SessionRow
                        key={item.workspace.id}
                        item={item}
                        active={item.workspace.id === currentId}
                        onSelect={() => onSelect(item.workspace.id)}
                        onRename={(name) => onRename(item.workspace.id, name)}
                        onArchive={() => onArchive(item.workspace.id)}
                        onRestore={() => onRestore(item.workspace.id)}
                        onDelete={() => onDelete(item.workspace.id)}
                      />
                    ))}
                  </ul>
                )}
              </li>
            );
          })}

          {query !== debouncedQuery && (
            <li role="status" className="flex items-center gap-2 px-3 py-4 text-sm text-ink-3">
              <Clock3 aria-hidden className="size-4" /> Searching conversations…
            </li>
          )}

          {matches.length === 0 && query === debouncedQuery && (
            <li className="px-3 py-4 text-sm leading-relaxed text-ink-3">
              {query.trim() && archivedMatches > 0 && !includeArchived
                ? "Matching archived sessions are hidden. Turn on Include archived to see them."
                : query.trim()
                  ? "No conversations match that search."
                  : "Your saved analyses will appear here."}
            </li>
          )}
        </ul>

        {matches.length > visibleCount && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
            className="m-2 shrink-0"
          >
            Load more sessions
          </Button>
        )}
      </div>
    </div>
  );
}

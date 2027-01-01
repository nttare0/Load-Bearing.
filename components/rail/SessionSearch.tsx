"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Archive, Search, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { SessionRow } from "@/components/rail/SessionRow";
import { SIDEBAR_ROW } from "@/components/app-sidebar";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";
import { hasSessionContent, searchSessions, type SessionListItem } from "@/lib/session-list";

const PAGE_SIZE = 30;

/**
 * Search, as a borderless sidebar row. Opening it (click, or ⌘K / Ctrl K
 * anywhere) shows a dialog with the query, the Include archived filter, and
 * the results. Picking a result opens that chat and closes the dialog.
 */
export function SessionSearch({
  workspaces,
  currentId,
  onSelect,
  onDelete,
  onRename,
  onArchive,
  onRestore,
  onPromote,
}: {
  workspaces: SessionListItem[];
  currentId: string | null;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onArchive: (id: string) => void;
  onRestore: (id: string) => void;
  onPromote?: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [includeArchived, setIncludeArchived] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [hint, setHint] = useState("⌘K");
  const inputRef = useRef<HTMLInputElement>(null);

  // Show the shortcut the reader's keyboard uses. Set after mount so the
  // server render and the first client render agree.
  useEffect(() => {
    if (!/Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent)) setHint("Ctrl K");
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedQuery(query), 180);
    return () => window.clearTimeout(timeout);
  }, [query]);

  useEffect(() => setVisibleCount(PAGE_SIZE), [debouncedQuery, includeArchived]);

  // ⌘K / Ctrl-K opens search from anywhere in the workspace.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const changeOpen = (next: boolean) => {
    setOpen(next);
    if (!next) {
      setQuery("");
      setDebouncedQuery("");
    }
  };

  // Empty shells (a new chat nobody typed in) stay out of the results.
  const matches = useMemo(
    () => searchSessions(workspaces, debouncedQuery, includeArchived).filter(hasSessionContent),
    [debouncedQuery, includeArchived, workspaces]
  );
  const shown = matches.slice(0, visibleCount);
  const archivedMatches = useMemo(
    () =>
      includeArchived
        ? 0
        : searchSessions(workspaces, debouncedQuery, true).filter(
            (item) => item.workspace.archivedAt && hasSessionContent(item)
          ).length,
    [debouncedQuery, includeArchived, workspaces]
  );

  const pick = (id: string) => {
    onSelect(id);
    changeOpen(false);
  };

  return (
    <>
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton
            tooltip={`Search (${hint})`}
            onClick={() => setOpen(true)}
            aria-keyshortcuts="Meta+K Control+K"
            className={`group/search ${SIDEBAR_ROW} border-0 bg-transparent`}
          >
            <Search />
            <span className="min-w-0 flex-1 truncate text-foreground group-data-[collapsible=icon]:hidden">Search</span>
            <kbd
              aria-hidden
              className="pointer-events-none shrink-0 rounded border border-[color-mix(in_srgb,var(--foreground)_8%,transparent)] px-1 font-sans text-[10px] leading-4 text-ink-3 opacity-0 transition-opacity group-hover/search:opacity-100 group-focus-visible/search:opacity-100 group-data-[collapsible=icon]:hidden"
            >
              {hint}
            </kbd>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>

      <Dialog.Root open={open} onOpenChange={changeOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/20" />
          <Dialog.Content
            onEscapeKeyDown={(event) => {
              // First Escape clears the query; the next one closes.
              if (query) {
                event.preventDefault();
                setQuery("");
              }
            }}
            className="fixed left-1/2 top-[12vh] z-50 flex max-h-[70vh] w-[min(560px,calc(100vw-2rem))] -translate-x-1/2 flex-col overflow-hidden rounded-xl border border-[color-mix(in_srgb,var(--foreground)_8%,transparent)] bg-[var(--to-surface)] text-foreground shadow-xl focus:outline-none"
          >
            <Dialog.Title className="sr-only">Search conversations</Dialog.Title>
            <Dialog.Description className="sr-only">Find a chat by its title or content.</Dialog.Description>

            <div className="flex items-center gap-2 border-b border-[color-mix(in_srgb,var(--foreground)_8%,transparent)] px-4 py-3">
              <Search aria-hidden className="size-[18px] shrink-0 text-ink-3" />
              <input
                ref={inputRef}
                type="search"
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search conversations"
                aria-label="Search conversations"
                className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-ink-3 [&::-webkit-search-cancel-button]:hidden"
              />
              {query && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setQuery("");
                    inputRef.current?.focus();
                  }}
                  className="flex size-7 shrink-0 items-center justify-center rounded-md text-ink-3 hover:bg-[color-mix(in_srgb,var(--foreground)_4%,transparent)] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BA5B3C]"
                >
                  <X aria-hidden className="size-[18px]" />
                </button>
              )}
              <button
                type="button"
                aria-pressed={includeArchived}
                onClick={() => setIncludeArchived((value) => !value)}
                className={`flex h-8 shrink-0 items-center gap-1.5 rounded-[8px] px-2 text-xs text-foreground hover:bg-[color-mix(in_srgb,var(--foreground)_4%,transparent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BA5B3C] ${
                  includeArchived ? "bg-[color-mix(in_srgb,var(--foreground)_6%,transparent)]" : "border border-[color-mix(in_srgb,var(--foreground)_8%,transparent)]"
                }`}
              >
                <Archive aria-hidden className="size-[18px]" />
                Include archived
              </button>
            </div>

            <ul aria-label="Search results" className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto p-2">
              {shown.map((item) => (
                <SessionRow
                  key={item.workspace.id}
                  item={item}
                  active={item.workspace.id === currentId}
                  onSelect={() => pick(item.workspace.id)}
                  onRename={(name) => onRename(item.workspace.id, name)}
                  onArchive={() => onArchive(item.workspace.id)}
                  onRestore={() => onRestore(item.workspace.id)}
                  onDelete={() => onDelete(item.workspace.id)}
                  onPromote={onPromote ? () => onPromote(item.workspace.id) : undefined}
                  branch={Boolean(item.workspace.parentId)}
                />
              ))}

              {query !== debouncedQuery && (
                <li role="status" className="px-2 py-4 text-sm text-ink-3">
                  Searching conversations…
                </li>
              )}

              {matches.length === 0 && query === debouncedQuery && (
                <li className="px-2 py-4 text-sm leading-relaxed text-ink-3">
                  {query.trim() && archivedMatches > 0
                    ? "Matching archived sessions are hidden. Turn on Include archived to see them."
                    : query.trim()
                      ? "No conversations match that search."
                      : "Your saved analyses will appear here."}
                </li>
              )}
            </ul>

            {matches.length > visibleCount && (
              <button
                type="button"
                onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
                className="m-2 flex h-9 shrink-0 items-center justify-center rounded-[8px] text-sm text-ink-3 hover:bg-[color-mix(in_srgb,var(--foreground)_4%,transparent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BA5B3C]"
              >
                Load more sessions
              </button>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}

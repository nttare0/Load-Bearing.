"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Archive, ArchiveRestore, GitBranch, GitMerge, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { SessionListItem } from "@/lib/session-list";

/**
 * One chat: its title on a single truncated line, and a ⋯ menu that appears
 * on hover or focus (and always on touch screens). Delete is two steps inside
 * the menu, so one slip can't remove a chat.
 */
export function SessionRow({
  item,
  active,
  onSelect,
  onRename,
  onArchive,
  onRestore,
  onDelete,
  onPromote,
  branch = false,
}: {
  item: SessionListItem;
  active: boolean;
  onSelect: () => void;
  onRename: (name: string) => void;
  onArchive: () => void;
  onRestore: () => void;
  onDelete: () => void;
  /** Makes this branch the main chat. Offered only on branches. */
  onPromote?: () => void;
  /** Indents the row under its main chat and marks it as a branch. */
  branch?: boolean;
}) {
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState(item.title);
  const [menuOpen, setMenuOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const { workspace, title } = item;
  const archived = Boolean(workspace.archivedAt);

  // Close the menu on Escape or a click elsewhere.
  useEffect(() => {
    if (!menuOpen) return;
    const close = () => setMenuOpen(false);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    const onDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) close();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onDown);
    };
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);

  const commitRename = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next = draft.trim();
    if (!next) return;
    onRename(next);
    setRenaming(false);
  };

  return (
    <li className="group/session">
      <div
        ref={rootRef}
        className={`group/row relative flex h-9 items-center gap-1 rounded-[8px] px-2 transition-colors ${
          branch ? "ml-4" : ""
        } ${
          active ? "bg-[color-mix(in_srgb,var(--foreground)_6%,transparent)]" : "hover:bg-[color-mix(in_srgb,var(--foreground)_4%,transparent)]"
        }`}
      >
        <button
          type="button"
          data-session-pick
          onClick={onSelect}
          aria-current={active ? "page" : undefined}
          className="flex h-full min-w-0 flex-1 items-center rounded-[8px] text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BA5B3C]"
        >
          {branch && <GitBranch aria-hidden className="mr-1.5 size-[14px] shrink-0 text-ink-3" />}
          <span className={`block min-w-0 truncate ${archived ? "text-ink-3" : "text-foreground"}`}>{title}</span>
        </button>

        <button
          type="button"
          aria-label={`Actions for ${title}`}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((value) => !value)}
          className={`flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-ink-3 transition-opacity hover:bg-[color-mix(in_srgb,var(--foreground)_6%,transparent)] hover:text-foreground focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BA5B3C] pointer-coarse:opacity-100 ${
            menuOpen ? "bg-[color-mix(in_srgb,var(--foreground)_6%,transparent)] text-foreground opacity-100" : "opacity-0 group-hover/row:opacity-100 group-focus-within/row:opacity-100"
          }`}
        >
          <MoreHorizontal aria-hidden className="size-[18px]" />
        </button>

        {menuOpen && (
          <div
            role="menu"
            aria-label={`Actions for ${title}`}
            className="absolute right-0 top-full z-30 mt-1 w-52 rounded-xl border border-[color-mix(in_srgb,var(--foreground)_8%,transparent)] bg-[var(--to-surface)] p-1.5 text-foreground shadow-[0_8px_24px_rgba(0,0,0,0.12)]"
          >
            <MenuItem
              icon={<Pencil aria-hidden className="size-[18px]" />}
              onClick={() => {
                closeMenu();
                setDraft(title);
                setRenaming(true);
              }}
            >
              Rename
            </MenuItem>
            <MenuItem
              icon={archived ? <ArchiveRestore aria-hidden className="size-[18px]" /> : <Archive aria-hidden className="size-[18px]" />}
              onClick={() => {
                closeMenu();
                if (archived) onRestore();
                else onArchive();
              }}
            >
              {archived ? "Restore" : "Archive"}
            </MenuItem>

            {onPromote && workspace.parentId && (
              <MenuItem
                icon={<GitMerge aria-hidden className="size-[18px]" />}
                onClick={() => {
                  closeMenu();
                  onPromote();
                }}
              >
                Make this the main chat
              </MenuItem>
            )}

            <div role="separator" className="my-1 h-px bg-[color-mix(in_srgb,var(--foreground)_8%,transparent)]" />

            <MenuItem
              danger
              icon={<Trash2 aria-hidden className="size-[18px]" />}
              onClick={() => {
                closeMenu();
                onDelete();
              }}
            >
              Delete
            </MenuItem>
          </div>
        )}
      </div>

      {renaming && (
        <form onSubmit={commitRename} className="flex items-center gap-1 px-2 pb-2 pt-1">
          <Input
            autoFocus
            aria-label={`Rename ${title}`}
            value={draft}
            maxLength={80}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") setRenaming(false);
            }}
            className="h-8 min-w-0 text-xs"
          />
          <Button type="submit" size="sm" className="h-8 px-2 text-xs">Save</Button>
          <Button type="button" variant="ghost" size="sm" className="h-8 px-2 text-xs" onClick={() => setRenaming(false)}>
            Cancel
          </Button>
        </form>
      )}
    </li>
  );
}

function MenuItem({
  icon,
  children,
  onClick,
  danger = false,
}: {
  icon: ReactNode;
  children: ReactNode;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={`flex h-8 w-full items-center gap-2.5 rounded-md px-2 text-left text-sm hover:bg-[color-mix(in_srgb,var(--foreground)_4%,transparent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BA5B3C] ${
        danger ? "text-[var(--to-danger)]" : "text-foreground"
      }`}
    >
      {icon}
      <span className="min-w-0 flex-1 truncate">{children}</span>
    </button>
  );
}

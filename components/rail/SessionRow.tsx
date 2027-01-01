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
  const [confirming, setConfirming] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const { workspace, title, reports } = item;
  const archived = Boolean(workspace.archivedAt);

  // Close the menu on Escape or a click elsewhere; closing also resets the
  // delete confirmation, so it never reopens already armed.
  useEffect(() => {
    if (!menuOpen) return;
    const close = () => {
      setMenuOpen(false);
      setConfirming(false);
    };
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

  const closeMenu = () => {
    setMenuOpen(false);
    setConfirming(false);
  };

  const commitRename = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next = draft.trim();
    if (!next) return;
    onRename(next);
    setRenaming(false);
  };

  const deleteLabel = reports > 0
    ? `Delete this chat and its ${reports === 1 ? "report" : `${reports} reports`}?`
    : "Delete this chat?";

  return (
    <li className="group/session">
      <div
        ref={rootRef}
        className={`group/row relative flex h-9 items-center gap-1 rounded-[8px] px-2 transition-colors ${
          branch ? "ml-4" : ""
        } ${
          active ? "bg-[rgba(0,0,0,0.06)]" : "hover:bg-[rgba(0,0,0,0.04)]"
        }`}
      >
        <button
          type="button"
          data-session-pick
          onClick={onSelect}
          aria-current={active ? "page" : undefined}
          className="flex h-full min-w-0 flex-1 items-center rounded-[8px] text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BA5B3C]"
        >
          {branch && <GitBranch aria-hidden className="mr-1.5 size-[14px] shrink-0 text-[#6B6B6B]" />}
          <span className={`block min-w-0 truncate ${archived ? "text-[#6B6B6B]" : "text-[#141414]"}`}>{title}</span>
        </button>

        <button
          type="button"
          aria-label={`Actions for ${title}`}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={() => {
            setConfirming(false);
            setMenuOpen((value) => !value);
          }}
          className={`flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-[#6B6B6B] transition-opacity hover:bg-[rgba(0,0,0,0.06)] hover:text-[#141414] focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BA5B3C] pointer-coarse:opacity-100 ${
            menuOpen ? "bg-[rgba(0,0,0,0.06)] text-[#141414] opacity-100" : "opacity-0 group-hover/row:opacity-100 group-focus-within/row:opacity-100"
          }`}
        >
          <MoreHorizontal aria-hidden className="size-[18px]" />
        </button>

        {menuOpen && (
          <div
            role="menu"
            aria-label={`Actions for ${title}`}
            className="absolute right-0 top-full z-30 mt-1 w-52 rounded-xl border border-[rgba(0,0,0,0.08)] bg-[#FAF9F7] p-1.5 text-[#141414] shadow-[0_8px_24px_rgba(0,0,0,0.12)]"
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

            <div role="separator" className="my-1 h-px bg-[rgba(0,0,0,0.08)]" />

            {confirming ? (
              <div className="flex flex-col gap-1.5 px-2 pb-1 pt-1.5">
                <span className="text-sm leading-snug text-[#141414]">{deleteLabel}</span>
                <div className="flex justify-end gap-1">
                  <button
                    type="button"
                    onClick={() => setConfirming(false)}
                    className="h-7 rounded-md px-2 text-sm text-[#6B6B6B] hover:bg-[rgba(0,0,0,0.04)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BA5B3C]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      closeMenu();
                      onDelete();
                    }}
                    className="h-7 rounded-md px-2 text-sm font-medium text-[var(--to-danger)] hover:bg-[rgba(0,0,0,0.04)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BA5B3C]"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ) : (
              <MenuItem
                danger
                icon={<Trash2 aria-hidden className="size-[18px]" />}
                onClick={() => setConfirming(true)}
              >
                Delete
              </MenuItem>
            )}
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
      className={`flex h-8 w-full items-center gap-2.5 rounded-md px-2 text-left text-sm hover:bg-[rgba(0,0,0,0.04)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BA5B3C] ${
        danger ? "text-[var(--to-danger)]" : "text-[#141414]"
      }`}
    >
      {icon}
      <span className="min-w-0 flex-1 truncate">{children}</span>
    </button>
  );
}

"use client";

import { useRef, useState, type FormEvent } from "react";
import { Archive, MoreHorizontal, RotateCcw } from "lucide-react";
import { DeleteButton } from "@/components/rare/delete-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { SessionListItem } from "@/lib/session-list";

/**
 * One chat: its title on a single truncated line, and a ⋯ menu that appears
 * on hover or focus (and always on touch screens). Nothing else is shown.
 */
export function SessionRow({
  item,
  active,
  onSelect,
  onRename,
  onArchive,
  onRestore,
  onDelete,
}: {
  item: SessionListItem;
  active: boolean;
  onSelect: () => void;
  onRename: (name: string) => void;
  onArchive: () => void;
  onRestore: () => void;
  onDelete: () => void;
}) {
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState(item.title);
  const menu = useRef<HTMLDetailsElement>(null);
  const { workspace, title, reports } = item;
  const archived = Boolean(workspace.archivedAt);

  const commitRename = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next = draft.trim();
    if (!next) return;
    onRename(next);
    setRenaming(false);
    menu.current?.removeAttribute("open");
  };

  return (
    <li className="group/session">
      <div
        className={`group/row relative flex h-9 items-center gap-1 rounded-[8px] px-2 transition-colors ${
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
          <span className={`block min-w-0 truncate ${archived ? "text-[#6B6B6B]" : "text-[#141414]"}`}>{title}</span>
        </button>

        <details ref={menu} className="relative shrink-0">
          <summary
            aria-label={`Actions for ${title}`}
            title={`Actions for ${title}`}
            className="flex size-7 cursor-pointer list-none items-center justify-center rounded-md text-[#6B6B6B] opacity-0 transition-opacity hover:bg-[rgba(0,0,0,0.06)] hover:text-[#141414] focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BA5B3C] group-hover/row:opacity-100 group-focus-within/row:opacity-100 group-has-[[open]]/row:opacity-100 pointer-coarse:opacity-100 [&::-webkit-details-marker]:hidden"
          >
            <MoreHorizontal aria-hidden className="size-[18px]" />
          </summary>
          <div className="absolute right-0 top-full z-30 mt-1 w-40 rounded-lg border border-[rgba(0,0,0,0.08)] bg-[#FAF9F7] p-1 shadow-sm">
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-[#141414] hover:bg-[rgba(0,0,0,0.04)]"
              onClick={() => {
                setDraft(title);
                setRenaming(true);
              }}
            >
              Rename
            </button>
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-[#141414] hover:bg-[rgba(0,0,0,0.04)]"
              onClick={() => (archived ? onRestore() : onArchive())}
            >
              {archived ? <RotateCcw aria-hidden className="size-[18px]" /> : <Archive aria-hidden className="size-[18px]" />}
              {archived ? "Restore" : "Archive"}
            </button>
            {/* The one delete control for the row: hold to delete, the same
                control the Report header uses. No second button. */}
            <div className="mt-1 flex items-center justify-end border-t border-[rgba(0,0,0,0.08)] px-1 pt-1.5">
              <DeleteButton
                tile={28}
                className="rounded-md"
                triggerLabel={`Delete ${title}${reports > 0 ? ` and its ${reports === 1 ? "report" : `${reports} reports`}` : ""}`}
                onConfirm={onDelete}
                onCancel={() => {
                  // Focus returns to the row's actions, not the page.
                  menu.current?.querySelector("summary")?.focus();
                }}
              />
            </div>
          </div>
        </details>
      </div>

      {renaming && (
        <form onSubmit={commitRename} className="flex items-center gap-1 px-2 pb-2 pt-1">
          <Input
            autoFocus
            aria-label={`Rename ${title}`}
            value={draft}
            maxLength={80}
            onChange={(event) => setDraft(event.target.value)}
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

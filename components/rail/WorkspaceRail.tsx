"use client";

import { useMemo, useState } from "react";
import { SessionRow } from "@/components/rail/SessionRow";
import { hasSessionContent, searchSessions, type SessionListItem } from "@/lib/session-list";

const PAGE_SIZE = 30;

/**
 * The Recents list: a flat, newest-first list of saved chats. Archived chats
 * are left out (search can still find them), and so is a chat that has no
 * message yet. Scrolling is handled by the sidebar's container.
 */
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
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const items = useMemo(
    () => searchSessions(workspaces, "", false).filter(hasSessionContent),
    [workspaces]
  );
  const shown = items.slice(0, visibleCount);

  return (
    <div className="flex flex-col gap-1">
      <ul aria-label="Recent chats" className="flex flex-col gap-1">
        {shown.map((item) => (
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

        {items.length === 0 && (
          <li className="px-2 py-2 text-xs leading-relaxed text-[#6B6B6B]">Your saved analyses will appear here.</li>
        )}
      </ul>

      {items.length > visibleCount && (
        <button
          type="button"
          onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
          className="flex h-9 w-full items-center rounded-[8px] px-2 text-left text-sm text-[#6B6B6B] hover:bg-[rgba(0,0,0,0.04)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BA5B3C]"
        >
          Load more sessions
        </button>
      )}
    </div>
  );
}

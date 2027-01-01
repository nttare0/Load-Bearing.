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
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  // Main chats, each followed by its branches. A branch whose main chat is not
  // in the list (archived, or empty) is shown on its own, so nothing vanishes.
  const rows = useMemo(() => {
    const visible = searchSessions(workspaces, "", false).filter(hasSessionContent);
    const ids = new Set(visible.map((item) => item.workspace.id));
    const out: { item: SessionListItem; branch: boolean }[] = [];
    for (const item of visible) {
      if (item.workspace.parentId && ids.has(item.workspace.parentId)) continue;
      out.push({ item, branch: false });
      for (const child of visible) {
        if (child.workspace.parentId === item.workspace.id) out.push({ item: child, branch: true });
      }
    }
    return out;
  }, [workspaces]);
  const shown = rows.slice(0, visibleCount);

  return (
    <div className="flex flex-col gap-1">
      <ul aria-label="Recent chats" className="flex flex-col gap-1">
        {shown.map(({ item, branch }) => (
          <SessionRow
            key={item.workspace.id}
            item={item}
            active={item.workspace.id === currentId}
            onSelect={() => onSelect(item.workspace.id)}
            onRename={(name) => onRename(item.workspace.id, name)}
            onArchive={() => onArchive(item.workspace.id)}
            onRestore={() => onRestore(item.workspace.id)}
            onDelete={() => onDelete(item.workspace.id)}
            onPromote={onPromote ? () => onPromote(item.workspace.id) : undefined}
            branch={branch}
          />
        ))}

        {rows.length === 0 && (
          <li className="px-2 py-2 text-xs leading-relaxed text-ink-3">Your saved analyses will appear here.</li>
        )}
      </ul>

      {rows.length > visibleCount && (
        <button
          type="button"
          onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
          className="flex h-9 w-full items-center rounded-[8px] px-2 text-left text-sm text-ink-3 hover:bg-[color-mix(in_srgb,var(--foreground)_4%,transparent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BA5B3C]"
        >
          Load more sessions
        </button>
      )}
    </div>
  );
}

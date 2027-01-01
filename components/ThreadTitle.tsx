"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Pencil, Plus, Trash2 } from "lucide-react";

/**
 * The thread's name, top-left, as a control rather than a heading.
 *
 * The reference puts the thing you are working on in the corner with a caret
 * beside it: clicking it switches what you are looking at, and renames it in
 * place. Nothing here is a separate settings screen, because a workspace is one
 * name and a list of reports.
 */
export function ThreadTitle({
  name,
  workspaces,
  currentId,
  onRename,
  onSelect,
  onDelete,
  onCreate,
}: {
  name: string;
  workspaces: { id: string; name: string; reports: number }[];
  currentId: string | null;
  onRename: (name: string) => void;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onCreate: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  /** Which row is asking "really?" — a delete from a menu used to be instant. */
  const [confirming, setConfirming] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onDown);
    };
  }, [open]);

  const commit = () => {
    const next = (draft ?? "").trim();
    if (next && next !== name) onRename(next);
    setDraft(null);
  };

  return (
    <div ref={rootRef} className="relative min-w-0">
      <div className="flex h-7 min-w-0 items-center">
        {draft === null ? (
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-haspopup="menu"
            className="flex min-w-0 items-center gap-[0.3125rem] rounded-[var(--to-radius-sm)] px-[0.25rem] text-[0.875rem] text-ink-2 hover:bg-[var(--to-surface-2)] hover:text-foreground"
          >
            <span className="max-w-[14rem] truncate">{name}</span>
            <ChevronDown aria-hidden className="size-3.5 shrink-0 text-ink-3" />
          </button>
        ) : (
          <input
            autoFocus
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={commit}
            onKeyDown={(event) => {
              if (event.key === "Enter") commit();
              if (event.key === "Escape") setDraft(null);
            }}
            aria-label="Workspace name"
            className="w-[14rem] rounded-[var(--to-radius-sm)] border border-[var(--to-border-strong)] bg-transparent px-[0.25rem] text-[0.875rem] outline-none"
          />
        )}
      </div>

      {open && (
        <div
          role="menu"
          aria-label="Workspaces"
          className="absolute left-0 top-[2.125rem] z-50 w-[16rem] rounded-xl border border-[rgba(0,0,0,0.08)] bg-[#FAF9F7] p-1.5 text-[#141414] shadow-[0_8px_24px_rgba(0,0,0,0.12)]"
        >
          <div className="flex h-7 items-center justify-between px-2">
            <span className="lb-label text-[0.625rem] text-[#6B6B6B]">Workspaces</span>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onCreate();
              }}
              className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs text-[#6B6B6B] hover:bg-[rgba(0,0,0,0.04)] hover:text-[#141414] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BA5B3C]"
            >
              <Plus aria-hidden className="size-[18px]" /> New
            </button>
          </div>

          <ul className="max-h-[16rem] overflow-y-auto">
            {workspaces.map((workspace) => {
              const active = workspace.id === currentId;
              const asking = confirming === workspace.id;
              return (
                <li key={workspace.id} className="group/row flex items-center">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onSelect(workspace.id);
                      setOpen(false);
                    }}
                    className="flex h-8 min-w-0 flex-1 items-center rounded-md px-2 text-left text-sm hover:bg-[rgba(0,0,0,0.04)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BA5B3C]"
                  >
                    <span className={`min-w-0 truncate ${active ? "font-medium text-[#141414]" : "text-[#141414]"}`}>
                      {workspace.name}
                    </span>
                  </button>
                  {workspaces.length > 1 &&
                    (asking ? (
                      <span className="flex shrink-0 items-center gap-0.5 pr-0.5">
                        <button
                          type="button"
                          onClick={() => setConfirming(null)}
                          className="h-7 rounded-md px-2 text-xs text-[#6B6B6B] hover:bg-[rgba(0,0,0,0.04)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BA5B3C]"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(workspace.id)}
                          aria-label={`Confirm deleting ${workspace.name}`}
                          className="h-7 rounded-md px-2 text-xs font-medium text-[var(--to-danger)] hover:bg-[rgba(0,0,0,0.04)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BA5B3C]"
                        >
                          Delete
                        </button>
                      </span>
                    ) : (
                      // Two steps, in place: opening a dialog for this would be
                      // heavier than the thing being deleted.
                      <button
                        type="button"
                        onClick={() => setConfirming(workspace.id)}
                        aria-label={`Delete ${workspace.name}`}
                        className="flex size-7 shrink-0 items-center justify-center rounded-md text-[#6B6B6B] hover:bg-[rgba(0,0,0,0.04)] hover:text-[var(--to-danger)] focus-visible:text-[var(--to-danger)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BA5B3C] pointer-coarse:opacity-100 opacity-0 group-hover/row:opacity-100 group-focus-within/row:opacity-100"
                      >
                        <Trash2 aria-hidden className="size-[18px]" />
                      </button>
                    ))}
                </li>
              );
            })}
          </ul>

          <div className="mt-1 border-t border-[rgba(0,0,0,0.08)] pt-1">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                setDraft(name);
              }}
              className="flex h-8 w-full items-center gap-2.5 rounded-md px-2 text-left text-sm text-[#141414] hover:bg-[rgba(0,0,0,0.04)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BA5B3C]"
            >
              <Pencil aria-hidden className="size-[18px]" />
              Rename this workspace
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

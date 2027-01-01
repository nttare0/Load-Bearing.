"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Pencil } from "lucide-react";

/**
 * The thread's name, top-left, as a control rather than a heading.
 *
 * Its only job is renaming. The menu offers "Rename this workspace" and
 * nothing else: switching, creating and deleting chats happen in the chat
 * list, not here.
 */
export function ThreadTitle({
  name,
  onRename,
}: {
  name: string;
  onRename: (name: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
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
          aria-label="Workspace"
          className="absolute left-0 top-[2.125rem] z-50 w-[16rem] rounded-xl border border-[color-mix(in_srgb,var(--foreground)_8%,transparent)] bg-[var(--to-surface)] p-1.5 text-foreground shadow-[0_8px_24px_rgba(0,0,0,0.12)]"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              setDraft(name);
            }}
            className="flex h-8 w-full items-center gap-2.5 rounded-md px-2 text-left text-sm text-foreground hover:bg-[color-mix(in_srgb,var(--foreground)_4%,transparent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BA5B3C]"
          >
            <Pencil aria-hidden className="size-[18px]" />
            Rename this workspace
          </button>
        </div>
      )}
    </div>
  );
}

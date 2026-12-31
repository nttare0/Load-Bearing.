"use client";

import { PanelRightClose, PanelRightOpen, PanelsTopLeft } from "lucide-react";
import { ThreadTitle } from "@/components/ThreadTitle";
import { Button } from "@/components/ui/button";

/**
 * The threaded view's top line: which workspace you are in on the left, and the
 * rail and panel toggles on the right. Below `xl` the panel toggle is
 * icon-only and drives the mobile drawer; on wide screens it is the labeled
 * pill that shows and hides the sticky column. (An earlier version hid the
 * toggle below `xl` entirely, which left threaded chats on a phone with no
 * way back into the panel once it was closed.)
 *
 * It is a bar only when there is a thread to host. An empty workspace keeps the
 * bare canvas the reference uses for a new conversation, where the only control
 * is the corner one.
 */
export function TopBar({
  name,
  workspaces,
  currentId,
  chatsOpen,
  onToggleChats,
  panelOpen,
  mobilePanelOpen,
  onTogglePanel,
  onRename,
  onSelect,
  onDelete,
  onCreate,
}: {
  name: string;
  workspaces: { id: string; name: string; reports: number }[];
  currentId: string | null;
  chatsOpen: boolean;
  onToggleChats: () => void;
  panelOpen: boolean;
  /** Below `xl`: whether the drawer is open (the desktop column uses `panelOpen`). */
  mobilePanelOpen: boolean;
  onTogglePanel: () => void;
  onRename: (name: string) => void;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onCreate: () => void;
}) {
  return (
    <div className="sticky top-0 z-20 flex h-[2.75rem] items-center gap-[0.25rem] border-b border-[var(--to-border)] bg-[var(--to-bg)]/85 px-[0.5rem] backdrop-blur-sm">
      <ThreadTitle
        name={name}
        workspaces={workspaces}
        currentId={currentId}
        onRename={onRename}
        onSelect={onSelect}
        onDelete={onDelete}
        onCreate={onCreate}
      />

      <div className="ml-auto flex shrink-0 items-center gap-[0.125rem]">
        <Button
          variant="ghost"
          size="icon"
          className="size-7 text-ink-3 hover:text-foreground"
          onClick={onToggleChats}
          aria-label={chatsOpen ? "Hide the chat list" : "Show the chat list"}
          aria-expanded={chatsOpen}
        >
          <PanelsTopLeft className="size-4" />
        </Button>
        <button
          type="button"
          onClick={onTogglePanel}
          aria-label={panelOpen || mobilePanelOpen ? "Hide the side panel" : "Show the side panel"}
          aria-expanded={panelOpen || mobilePanelOpen}
          title={panelOpen || mobilePanelOpen ? "Hide side panel" : "Show side panel"}
          className={`inline-flex size-8 items-center justify-center gap-1.5 rounded-full border border-[var(--to-border)] shadow-sm transition-colors xl:size-auto xl:px-2.5 xl:py-1 xl:text-xs xl:font-medium ${panelOpen || mobilePanelOpen ? "bg-[var(--to-accent-soft)] text-[var(--to-ink)]" : "bg-[var(--to-surface)] text-[var(--to-ink-2)] hover:bg-[var(--to-surface-2)] hover:text-[var(--to-ink)]"}`}
        >
          {panelOpen || mobilePanelOpen ? <PanelRightClose size={14} aria-hidden /> : <PanelRightOpen size={14} aria-hidden />}
          <span className="hidden xl:inline">Panel</span>
        </button>
      </div>
    </div>
  );
}

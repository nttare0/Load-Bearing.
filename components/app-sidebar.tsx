"use client";

import * as React from "react";
import { FileText, Plus, Scale, Settings2 } from "lucide-react";

import { NavSecondary } from "@/components/nav-secondary";
import { WorkspaceRail } from "@/components/rail/WorkspaceRail";
import type { SessionListItem } from "@/lib/session-list";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";

/**
 * The sidebar, in the sidebar-10 layout: a header with the app and the primary
 * action, the scrolling content, and a secondary navigation at the bottom.
 *
 * The sample data in the block (teams, favourites, workspace pages, inbox
 * counts) is not used. Every item here is backed by something in this app:
 * the saved chats, the Settings page, and the legal pages.
 */
export function AppSidebar({
  workspaces,
  currentId,
  onSelect,
  onCreate,
  onDelete,
  onRename,
  onArchive,
  onRestore,
}: {
  workspaces: SessionListItem[];
  currentId: string | null;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onDelete: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onArchive: (id: string) => void;
  onRestore: (id: string) => void;
}) {
  return (
    <Sidebar className="border-r-0">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <a href="/">
                <img src="/icon.svg" alt="" width="24" height="24" className="size-6" />
                <span className="font-semibold tracking-tight">Load-Bearing</span>
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={onCreate}>
              <Plus />
              <span>New analysis</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Chats</SidebarGroupLabel>
          <WorkspaceRail
            workspaces={workspaces}
            currentId={currentId}
            onSelect={onSelect}
            onCreate={onCreate}
            onDelete={onDelete}
            onRename={onRename}
            onArchive={onArchive}
            onRestore={onRestore}
          />
        </SidebarGroup>

        <NavSecondary
          className="mt-auto"
          items={[
            { title: "Settings", url: "/settings", icon: Settings2 },
            { title: "Privacy", url: "/privacy", icon: FileText },
            { title: "Terms", url: "/terms", icon: Scale },
          ]}
        />
      </SidebarContent>

      <SidebarStorageNote />
      <SidebarRail />
    </Sidebar>
  );
}

/** One quiet line at the foot of the sidebar: where the chats are kept. */
function SidebarStorageNote() {
  const { state } = useSidebar();
  if (state === "collapsed") return null;
  return (
    <p className="px-3 pb-3 text-xs leading-relaxed text-ink-3">Chats are saved in this browser only.</p>
  );
}

/**
 * Gives the parts of the page that sit beside the sidebar one toggle that works
 * on both layouts. On desktop it flips the sidebar's open state; on mobile it
 * opens the sheet. Pages cannot call `useSidebar` themselves, because it has to
 * sit inside the provider.
 */
export function SidebarControls({
  children,
}: {
  children: (controls: { isOpen: boolean; toggle: () => void }) => React.ReactNode;
}) {
  const { isMobile, open, openMobile, setOpen, setOpenMobile } = useSidebar();
  const isOpen = isMobile ? openMobile : open;
  const toggle = () => (isMobile ? setOpenMobile(!openMobile) : setOpen(!open));
  return <>{children({ isOpen, toggle })}</>;
}

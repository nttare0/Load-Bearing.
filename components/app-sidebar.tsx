"use client";

import type { ReactNode } from "react";
import { Plus, Settings2 } from "lucide-react";
import { WorkspaceRail } from "@/components/rail/WorkspaceRail";
import type { SessionListItem } from "@/lib/session-list";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";

/**
 * The app's sidebar, laid out as the shadcn sidebar-10 block: a header with
 * the brand and the primary action, the scrolling content, and a footer.
 *
 * What is real here: the saved chats (the list that used to live in the old
 * chat panel), the New analysis action, Settings, and the storage note. The
 * block's sample teams, favourites and placeholder links are not included,
 * because nothing in this app backs them.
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
  onSettings,
}: {
  workspaces: SessionListItem[];
  currentId: string | null;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onDelete: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onArchive: (id: string) => void;
  onRestore: (id: string) => void;
  onSettings: () => void;
}) {
  return (
    <Sidebar collapsible="offcanvas">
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
            <SidebarMenuButton onClick={onCreate} tooltip="New analysis">
              <Plus />
              <span>New analysis</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Chats</SidebarGroupLabel>
          <SidebarGroupContent>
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
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={onSettings} tooltip="Settings">
              <Settings2 />
              <span>Settings</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        <p className="px-2 pt-1 text-xs leading-relaxed text-ink-3">Chats are saved in this browser only.</p>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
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
  children: (controls: { isOpen: boolean; toggle: () => void }) => ReactNode;
}) {
  const { isMobile, open, openMobile, setOpen, setOpenMobile } = useSidebar();
  const isOpen = isMobile ? openMobile : open;
  const toggle = () => (isMobile ? setOpenMobile(!openMobile) : setOpen(!open));
  return <>{children({ isOpen, toggle })}</>;
}

"use client";

import type { MouseEvent, ReactNode } from "react";
import { Plus, Scale, Settings2 } from "lucide-react";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";

/**
 * Shared row treatment: 36px tall, 14px text, 8px radius and side padding,
 * 18px outline icons. In the icon rail the row becomes a 36px square.
 */
export const SIDEBAR_ROW =
  "h-9 gap-2 rounded-[8px] px-2 text-sm text-foreground hover:bg-[color-mix(in_srgb,var(--foreground)_4%,transparent)] hover:text-foreground active:bg-[color-mix(in_srgb,var(--foreground)_6%,transparent)] active:text-foreground data-[active=true]:bg-[color-mix(in_srgb,var(--foreground)_6%,transparent)] data-[active=true]:font-normal data-[active=true]:text-foreground focus-visible:ring-2 focus-visible:ring-[#BA5B3C] [&>svg]:size-[18px] [&>svg]:shrink-0 group-data-[collapsible=icon]:!size-9 group-data-[collapsible=icon]:!p-0 group-data-[collapsible=icon]:justify-center";

/**
 * The sidebar, top to bottom: brand and collapse control, New chat, search,
 * the recent chats (the only part that scrolls), and Settings pinned at the
 * foot. Terms and Privacy live in Settings. The chat list and search are
 * passed in because the page owns the saved sessions.
 *
 * Desktop collapses to a 56px icon rail with tooltips; the open state is
 * remembered by the page. On a phone the sidebar is a slide-over drawer, and
 * picking a chat closes it.
 */
export function AppSidebar({
  chats,
  search,
  onCreate,
  ...props
}: React.ComponentProps<typeof Sidebar> & {
  /** The recent chats list. */
  chats?: ReactNode;
  /** The search trigger and its dialog. */
  search?: ReactNode;
  /** Starts a new chat. */
  onCreate: () => void;
}) {
  const { isMobile, setOpenMobile } = useSidebar();

  // Any chat row marked data-session-pick closes the drawer on a phone. The
  // search dialog is a React child of the content, so its picks bubble here.
  const closeDrawerOnPick = (event: MouseEvent<HTMLDivElement>) => {
    if (!isMobile) return;
    const target = event.target as Element | null;
    if (target?.closest?.("[data-session-pick]")) setOpenMobile(false);
  };

  return (
    <Sidebar
      collapsible="icon"
      className="border-r border-[color-mix(in_srgb,var(--foreground)_8%,transparent)] bg-sidebar text-foreground"
      {...props}
    >
      <SidebarHeader className="gap-0 p-2 pb-0">
        <div className="flex h-10 items-center gap-2 px-1 group-data-[collapsible=icon]:h-auto group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:px-0">
          <SidebarTrigger className="size-8 shrink-0 text-ink-3 hover:text-foreground" />
          <span className="flex min-w-0 items-center gap-2">
            <span
              aria-hidden
              className="flex size-6 shrink-0 items-center justify-center rounded-md bg-[var(--to-accent-soft)] text-foreground"
            >
              <Scale className="size-3.5" />
            </span>
            <span className="truncate text-sm font-semibold tracking-tight group-data-[collapsible=icon]:hidden">
              Load-Bearing
            </span>
          </span>
        </div>
      </SidebarHeader>

      <SidebarContent
        onClickCapture={closeDrawerOnPick}
        className="gap-4 overflow-hidden p-2 group-data-[collapsible=icon]:overflow-hidden"
      >
        <div className="flex shrink-0 flex-col gap-1">
          <SidebarMenu className="gap-1">
            <SidebarMenuItem>
              <SidebarMenuButton tooltip="New chat" onClick={onCreate} className={SIDEBAR_ROW}>
                <Plus />
                <span className="group-data-[collapsible=icon]:hidden">New chat</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
          {search}
        </div>

        <div className="flex min-h-0 flex-1 flex-col group-data-[collapsible=icon]:hidden">
          <h2 className="shrink-0 px-2 pb-1 pt-1 text-xs font-normal text-ink-3">Recents</h2>
          <div className="min-h-0 flex-1 overflow-y-auto">{chats}</div>
        </div>
      </SidebarContent>

      <SidebarFooter className="p-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild tooltip="Settings" className={SIDEBAR_ROW}>
              <a href="/settings">
                <Settings2 />
                <span className="group-data-[collapsible=icon]:hidden">Settings</span>
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

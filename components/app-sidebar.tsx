"use client";

import type { ReactNode } from "react";
import { Plus, Scale, Settings2 } from "lucide-react";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarTrigger,
} from "@/components/ui/sidebar";

/**
 * The sidebar, laid out like a chat app's: the brand and collapse control at
 * the top, a new-chat action, the saved chats in date groups, and settings at
 * the foot. The legal links live in the site footer only, so they appear once.
 *
 * Every item is backed by something in this app. The chat list is passed in
 * (the page owns the saved sessions); the rest is fixed.
 */
export function AppSidebar({
  chats,
  onCreate,
  ...props
}: React.ComponentProps<typeof Sidebar> & {
  /** The saved chat list, rendered by the page. */
  chats?: ReactNode;
  /** Starts a new chat. */
  onCreate: () => void;
}) {
  return (
    <Sidebar className="border-r-0" {...props}>
      <SidebarHeader>
        <div className="flex items-center justify-between px-2 py-1">
          <span className="flex items-center gap-2 font-semibold tracking-tight text-ink">
            <span
              aria-hidden
              className="flex size-6 items-center justify-center rounded-md bg-[var(--to-accent-soft)] text-[var(--to-ink)]"
            >
              <Scale className="size-3.5" />
            </span>
            Load-Bearing
          </span>
          <SidebarTrigger className="text-ink-3" />
        </div>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton variant="outline" onClick={onCreate}>
              <Plus />
              <span>New chat</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup className="p-0">
          <SidebarGroupContent>{chats}</SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild>
              <a href="/settings">
                <Settings2 />
                <span>Settings</span>
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

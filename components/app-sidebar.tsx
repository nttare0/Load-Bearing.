"use client";

import type { ReactNode } from "react";
import { Bot, FileText, Plus, Scale, Settings2 } from "lucide-react";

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
 * the top, a new-analysis action, the saved chats in date groups, and the
 * settings and legal pages at the foot.
 *
 * Every item is backed by something in this app. The chat list is passed in
 * (the page owns the saved sessions); the rest is fixed.
 */
export function AppSidebar({
  chats,
  onCreate,
  onAct,
  actOpen = false,
  ...props
}: React.ComponentProps<typeof Sidebar> & {
  /** The saved chat list, rendered by the page. */
  chats?: ReactNode;
  /** Starts a new analysis. */
  onCreate: () => void;
  /** Toggles the Act harness panel inside the workspace. One entry point:
   *  Act is a mode of this screen, not a route of its own. */
  onAct?: () => void;
  /** Whether the Act panel is currently showing. */
  actOpen?: boolean;
}) {
  return (
    <Sidebar className="border-r-0" {...props}>
      <SidebarHeader>
        <div className="flex items-center justify-between px-2 py-1">
          <span className="font-semibold tracking-tight text-ink">Load-Bearing</span>
          <SidebarTrigger className="text-ink-3" />
        </div>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={onCreate}>
              <Plus />
              <span>New analysis</span>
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
            <SidebarMenuButton isActive={actOpen} onClick={onAct} aria-pressed={actOpen}>
              <Bot />
              <span>Act</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton asChild>
              <a href="/settings">
                <Settings2 />
                <span>Settings</span>
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        <div className="flex flex-wrap gap-x-3 gap-y-1 px-2 pt-2 text-xs text-ink-3">
          <a href="/terms" className="inline-flex items-center gap-1 hover:text-ink">
            <Scale aria-hidden className="size-3" /> Terms
          </a>
          <a href="/privacy" className="inline-flex items-center gap-1 hover:text-ink">
            <FileText aria-hidden className="size-3" /> Privacy
          </a>
        </div>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

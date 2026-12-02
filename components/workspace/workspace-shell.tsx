"use client";

import { Bot, Code, Columns2, Image, MessageSquare, Search, Sparkles, Type, Video, Zap } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { CookieNotice } from "@/components/site/cookie-notice";
import { Wordmark } from "@/components/site/wordmark";
import { Button } from "@/components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { SIDEBAR_MODES, type ModeIcon } from "@/lib/arena/workspace";
import { isActive, PRIMARY_NAV } from "@/lib/nav";

const ICONS: Record<ModeIcon, typeof MessageSquare> = {
  chat: MessageSquare,
  columns: Columns2,
  direct: Zap,
  max: Sparkles,
  text: Type,
  image: Image,
  search: Search,
  video: Video,
  code: Code,
  agent: Bot,
};

/**
 * The workspace sidebar: new chat, the leaderboards, every mode, and the
 * content pages. On a phone it is a sheet that closes after a tap.
 */
function AppSidebar() {
  const pathname = usePathname();
  const { isMobile, setOpenMobile } = useSidebar();

  // On a phone the sidebar covers the page, so it closes once a link is used.
  const closeOnMobile = () => {
    if (isMobile) setOpenMobile(false);
  };

  return (
    <Sidebar collapsible="offcanvas">
      <SidebarHeader className="border-b border-sidebar-border">
        <div className="flex h-10 items-center justify-between">
          <Wordmark />
          <SidebarTrigger className="md:hidden" aria-label="Close sidebar" />
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={pathname === "/"}>
                  <Link href="/" onClick={closeOnMobile}>
                    <MessageSquare />
                    <span>New chat</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={isActive(pathname, "/leaderboard")}>
                  <Link href="/leaderboard" onClick={closeOnMobile}>
                    <Sparkles />
                    <span>Leaderboards</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Modes</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {SIDEBAR_MODES.map((mode) => {
                const Icon = ICONS[mode.icon];
                return (
                  <SidebarMenuItem key={mode.path}>
                    <SidebarMenuButton asChild isActive={pathname === `/${mode.path}`}>
                      <Link href={`/${mode.path}`} onClick={closeOnMobile}>
                        <Icon />
                        <span>{mode.label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>More</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {PRIMARY_NAV.filter((item) => item.href !== "/leaderboard").map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton asChild isActive={isActive(pathname, item.href)}>
                    <Link href={item.href} onClick={closeOnMobile}>
                      <span>{item.label}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <div className="rounded-lg border border-sidebar-border bg-canvas p-3 text-sm">
          <p className="font-medium text-ink">A static clone</p>
          <p className="mt-1 text-ink-3">No accounts and no live models. Every figure is a dated snapshot.</p>
          <Button asChild size="sm" variant="outline" className="mt-3 w-full">
            <Link href="/leaderboard" onClick={closeOnMobile}>
              See the leaderboards
            </Link>
          </Button>
        </div>
        <nav aria-label="Legal" className="flex flex-wrap gap-x-3 gap-y-1 px-2 text-xs text-ink-3">
          <Link href="/terms-of-use" className="hover:text-ink hover:underline" onClick={closeOnMobile}>
            Terms of Use
          </Link>
          <Link href="/privacy-policy" className="hover:text-ink hover:underline" onClick={closeOnMobile}>
            Privacy Policy
          </Link>
          <Link href="/cookie-policy" className="hover:text-ink hover:underline" onClick={closeOnMobile}>
            Cookies
          </Link>
        </nav>
      </SidebarFooter>
    </Sidebar>
  );
}

/**
 * The frame for the app shell: the sidebar on the left and a slim bar above
 * the page with the sidebar toggle and a way back to the leaderboards.
 */
export function WorkspaceShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SidebarProvider>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <AppSidebar />
        <SidebarInset id="main">
          <header className="sticky top-0 z-30 flex h-12 items-center gap-2 border-b border-line bg-canvas/95 px-3 backdrop-blur-sm">
            <SidebarTrigger aria-label="Toggle sidebar" />
            <span className="md:hidden">
              <Wordmark showName={false} />
            </span>
            <nav aria-label="Workspace" className="ml-auto flex items-center gap-1 text-sm">
              <Link href="/leaderboard" className="rounded-md px-2 py-1.5 text-ink-2 hover:bg-surface-2 hover:text-ink">
                Leaderboards
              </Link>
              <Link
                href="/how-it-works"
                className="hidden rounded-md px-2 py-1.5 text-ink-2 hover:bg-surface-2 hover:text-ink sm:inline-block"
              >
                How it works
              </Link>
            </nav>
          </header>
          {children}
        </SidebarInset>
      </SidebarProvider>
      <CookieNotice />
    </>
  );
}

"use client";

import { Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { Wordmark } from "@/components/site/wordmark";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { isActive, PRIMARY_NAV } from "@/lib/nav";
import { cn } from "@/lib/utils";

/**
 * The header for content pages. One `<nav>` landmark; on narrow screens the
 * same links move into a sheet, so there is never a second navigation to keep
 * in step. The current page is marked with `aria-current="page"`.
 */
export function SiteHeader() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/95 backdrop-blur-sm">
      <div className="page-wrap flex h-[var(--header-h)] items-center gap-4">
        <Wordmark />

        <nav aria-label="Main" className="hidden md:block">
          <ul className="flex items-center gap-1">
            {PRIMARY_NAV.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "rounded-md px-3 py-2 text-sm transition-colors",
                      active ? "bg-highlight-soft font-medium text-ink" : "text-ink-2 hover:bg-surface-2 hover:text-ink"
                    )}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {/* From 768px up. Below that the sticky bar carries the same action. */}
          <Button asChild size="sm" className="hidden md:inline-flex">
            <Link href="/chat">Open the arena</Link>
          </Button>

          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" className="md:hidden" aria-label="Open menu">
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[min(20rem,85vw)] p-0">
              <SheetHeader className="border-b border-line p-4">
                <SheetTitle className="text-left">
                  <Wordmark />
                </SheetTitle>
                <SheetDescription className="sr-only">Site navigation</SheetDescription>
              </SheetHeader>
              <nav aria-label="Mobile" className="p-2">
                <ul className="space-y-1">
                  {PRIMARY_NAV.map((item) => {
                    const active = isActive(pathname, item.href);
                    return (
                      <li key={item.href}>
                        <SheetClose asChild>
                          <Link
                            href={item.href}
                            aria-current={active ? "page" : undefined}
                            className={cn(
                              "block rounded-md px-3 py-2.5 text-base",
                              active ? "bg-highlight-soft font-medium text-ink" : "text-ink-2 hover:bg-surface-2 hover:text-ink"
                            )}
                          >
                            {item.label}
                          </Link>
                        </SheetClose>
                      </li>
                    );
                  })}
                </ul>
              </nav>
              <div className="border-t border-line p-4">
                <Button asChild className="w-full">
                  <Link href="/chat">Open the arena</Link>
                </Button>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}

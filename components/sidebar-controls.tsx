"use client"

import type { ReactNode } from "react"
import { useSidebar } from "@/components/ui/sidebar"

/**
 * Gives the parts of the page that sit beside the sidebar one toggle that works
 * on both layouts. On desktop it flips the sidebar's open state; on mobile it
 * opens the sheet. Pages cannot call `useSidebar` themselves, because it has to
 * sit inside the provider.
 */
export function SidebarControls({
  children,
}: {
  children: (controls: { isOpen: boolean; toggle: () => void }) => ReactNode
}) {
  const { isMobile, open, openMobile, setOpen, setOpenMobile } = useSidebar()
  const isOpen = isMobile ? openMobile : open
  const toggle = () => (isMobile ? setOpenMobile(!openMobile) : setOpen(!open))
  return <>{children({ isOpen, toggle })}</>
}

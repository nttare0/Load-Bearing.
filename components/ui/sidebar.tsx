"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * A collapsible side panel, in the shadcn sidebar pattern.
 *
 * Controlled: the parent owns `open`, so the existing persistence (the
 * `load-bearing:rail-open` key) and the top-bar toggle keep working unchanged.
 *
 * Desktop only, as the panel it replaces was. On small screens the mobile bar
 * handles navigation, so this renders `hidden` below `md`.
 *
 * What this adds over the bare `div` it replaces:
 * - Ctrl/Cmd+B toggles it, unless the focus is in a text field.
 * - When collapsed it is `inert`, so its links and inputs leave the tab order
 *   and cannot be reached by a screen reader. The old version only faded it.
 * - It is an `aside` landmark with `data-state`, so styling and tests can
 *   read the state without parsing class names.
 */
export function Sidebar({
  open,
  onOpenChange,
  label,
  width = "15rem",
  className,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Names the landmark for screen readers. */
  label: string;
  /** Expanded width, as a CSS length. */
  width?: string;
  className?: string;
  children: React.ReactNode;
}) {
  React.useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return;
      if (event.key.toLowerCase() !== "b") return;
      const target = event.target as HTMLElement | null;
      // Ctrl+B is "bold" in text fields. Leave those alone.
      if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
      event.preventDefault();
      onOpenChange(!open);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  // React 18 cannot render a boolean `inert` (it warns and drops it), so the
  // attribute is set on the node itself. Layout effect: no frame where the
  // hidden links are focusable.
  const ref = React.useRef<HTMLElement>(null);
  React.useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (open) node.removeAttribute("inert");
    else node.setAttribute("inert", "");
  }, [open]);

  return (
    <aside
      aria-label={label}
      data-state={open ? "expanded" : "collapsed"}
      ref={ref}
      style={{ width: open ? width : 0 }}
      className={cn(
        "hidden shrink-0 overflow-hidden border-r transition-[width,opacity,border-color] duration-200 ease-out md:flex",
        open ? "border-[var(--to-border)] opacity-100" : "border-transparent opacity-0",
        className,
      )}
    >
      <div className="flex h-full min-w-0 flex-none flex-col" style={{ width }}>
        {children}
      </div>
    </aside>
  );
}

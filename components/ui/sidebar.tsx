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
type SidebarContextValue = { open: boolean; toggle: () => void };
const SidebarContext = React.createContext<SidebarContextValue | null>(null);

/** The open state and toggle, for the parts that sit inside a `Sidebar`. */
export function useSidebar(): SidebarContextValue {
  const value = React.useContext(SidebarContext);
  if (!value) throw new Error("useSidebar must be used inside <Sidebar>");
  return value;
}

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

  const toggle = React.useCallback(() => onOpenChange(!open), [open, onOpenChange]);

  return (
    <SidebarContext.Provider value={{ open, toggle }}>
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
    </SidebarContext.Provider>
  );
}

/** Top of the sidebar: brand, primary action, and the collapse control. */
export function SidebarHeader({ className, children }: { className?: string; children: React.ReactNode }) {
  return <header className={cn("flex shrink-0 flex-col gap-3 p-3", className)}>{children}</header>;
}

/** The scrolling middle. Takes the leftover height. */
export function SidebarContent({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("flex min-h-0 flex-1 flex-col", className)}>{children}</div>;
}

/** Bottom of the sidebar: status and quiet secondary text. */
export function SidebarFooter({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <footer className={cn("shrink-0 border-t border-[var(--to-border)] px-3 py-2 text-xs text-ink-3", className)}>
      {children}
    </footer>
  );
}

/** Collapses or expands its `Sidebar`. Announces the state it will change to. */
export function SidebarTrigger({ className }: { className?: string }) {
  const { open, toggle } = useSidebar();
  return (
    <button
      type="button"
      onClick={toggle}
      aria-expanded={open}
      aria-label={open ? "Collapse sidebar" : "Expand sidebar"}
      title={`${open ? "Collapse" : "Expand"} sidebar (Ctrl/Cmd+B)`}
      className={cn(
        "inline-flex size-8 shrink-0 items-center justify-center rounded-md text-ink-3 hover:bg-[var(--to-surface-2)] hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--to-accent)]",
        className,
      )}
    >
      <PanelIcon />
    </button>
  );
}

function PanelIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M9 3v18" />
    </svg>
  );
}

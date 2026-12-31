"use client";

/**
 * The one piece of chrome in the top-right corner.
 *
 * A mark only: the wordmark that lived here was removed — the beam glyph
 * alone says what this is, and it links to the source. Words belong to the
 * sidebar, which already carries the name.
 */
export function BeamToggle() {
  return (
    <a
      href="https://github.com/nttare0/Load-Bearing."
      aria-label="Load-Bearing — source on GitHub"
      title="Load-Bearing on GitHub"
      className="pointer-events-auto flex items-center justify-center rounded-[var(--to-radius-sm)] p-[0.375rem] text-ink-3 no-underline transition-colors hover:bg-[var(--to-surface-2)] hover:text-foreground"
    >
      <svg viewBox="0 0 20 20" aria-hidden className="size-[0.875rem] shrink-0">
        <path d="M3 17 10 3l7 14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M6.2 11h7.6M10 3v14" fill="none" stroke="currentColor" strokeWidth="1.6" />
      </svg>
    </a>
  );
}

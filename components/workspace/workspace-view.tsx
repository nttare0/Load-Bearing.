import { Bot, Code, Image, Search, Sparkles, Video } from "lucide-react";
import Link from "next/link";

import { Composer } from "@/components/workspace/composer";
import { MODALITIES, MODALITY_BASE, VARIANTS, type Mode, type Modality } from "@/lib/arena/workspace";
import { cn } from "@/lib/utils";

const SHORTCUTS: { modality: Modality; label: string; blurb: string; icon: typeof Image }[] = [
  { modality: "image", label: "Image", blurb: "Generate and edit images", icon: Image },
  { modality: "search", label: "Search", blurb: "Answers that need the web", icon: Search },
  { modality: "video", label: "Video", blurb: "Generate and edit video", icon: Video },
  { modality: "code", label: "Code", blurb: "Build working apps", icon: Code },
  { modality: "agent", label: "Agent", blurb: "Tasks carried out for you", icon: Bot },
];

/**
 * One screen, configured by the mode: the heading, the way to compare within
 * the modality, the composer, and shortcuts to the other modalities.
 */
export function WorkspaceView({ mode }: { mode: Mode }) {
  const base = MODALITY_BASE[mode.modality];
  // Video and agent have a single mode, so there is nothing to switch between.
  const variants = mode.modality === "video" || mode.modality === "agent" ? [] : VARIANTS;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 md:py-16">
      <p className="text-xs font-semibold tracking-wide text-ink-3 uppercase">{mode.title}</p>
      <h1 className="font-display mt-2 text-3xl sm:text-4xl md:text-5xl">{mode.hero}</h1>
      <p className="mt-3 max-w-2xl text-base text-ink-2 sm:text-lg">{mode.lede}</p>

      {variants.length > 0 ? (
        <nav aria-label="How to compare" className="scroll-strip mt-6">
          {variants.map((variant) => {
            const path = `/${base}${variant.suffix}`;
            const active = `/${mode.path}` === path;
            return (
              <Link
                key={variant.kind}
                href={path}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-sm transition-colors",
                  active
                    ? "border-ink bg-ink text-primary-foreground"
                    : "border-line bg-surface text-ink-2 hover:bg-surface-2 hover:text-ink"
                )}
              >
                {variant.label}
              </Link>
            );
          })}
        </nav>
      ) : null}

      <div className="mt-6">
        <Composer mode={mode} />
      </div>

      <nav aria-label="Other modalities" className="mt-10">
        <h2 className="text-xs font-semibold tracking-wide text-ink-3 uppercase">Explore</h2>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2 md:grid-cols-3">
          <li>
            <Shortcut href="/max" label="Max" blurb="The router picks the model" icon={Sparkles} active={mode.path === "max"} />
          </li>
          {SHORTCUTS.map((shortcut) => (
            <li key={shortcut.modality}>
              <Shortcut
                href={`/${MODALITY_BASE[shortcut.modality]}`}
                label={shortcut.label}
                blurb={shortcut.blurb}
                icon={shortcut.icon}
                active={shortcut.modality === mode.modality}
              />
            </li>
          ))}
        </ul>
      </nav>

      <nav aria-label="Modalities" className="scroll-strip mt-8">
        {MODALITIES.map((item) => (
          <Link
            key={item.modality}
            href={`/${MODALITY_BASE[item.modality]}`}
            aria-current={item.modality === mode.modality ? "page" : undefined}
            className={cn(
              "rounded-md px-2 py-1 text-sm",
              item.modality === mode.modality ? "font-medium text-ink underline underline-offset-4" : "text-ink-3 hover:text-ink"
            )}
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}

function Shortcut({
  href,
  label,
  blurb,
  icon: Icon,
  active,
}: {
  href: string;
  label: string;
  blurb: string;
  icon: typeof Image;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-full items-start gap-3 rounded-lg border p-3 transition-colors",
        active ? "border-ink bg-surface" : "border-line bg-surface hover:bg-surface-2"
      )}
    >
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md bg-canvas text-ink">
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-medium text-ink">{label}</span>
        <span className="block text-sm text-ink-3">{blurb}</span>
      </span>
    </Link>
  );
}

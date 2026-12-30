import type { Metadata } from "next";
import { AICitationsShowcase } from "@/components/ai-citations-showcase";

export const metadata: Metadata = {
  title: "AI Citations — components",
  alternates: { canonical: "/showcase/ai-citations" },
  description:
    "The AICitations card from Kokonut UI, added to Load-Bearing: an answer whose claims carry source chips with hover previews and a numbered source list.",
};

/**
 * A living manual page for `components/ai-citations.tsx`: the demo, your
 * own parts and sources, and the Load-Bearing evidence mapping.
 */
export default function AICitationsShowcasePage() {
  return (
    <main className="mx-auto w-full max-w-[46rem] px-4 pt-[3.75rem] pb-20">
      <p className="text-center text-[0.6875rem] tracking-[0.14em] text-[var(--to-ink-3)] uppercase">
        Components · Kokonut UI
      </p>
      <h1
        className="mt-2 text-center text-[2rem] leading-tight font-normal text-[var(--to-ink)]"
        style={{ fontFamily: "var(--to-font-serif)" }}
      >
        AI Citations
      </h1>
      <p className="mx-auto mt-2 max-w-[34rem] text-center text-sm leading-relaxed text-[var(--to-ink-2)]">
        An answer that shows its working: every claim carries a chip, every
        chip previews its source, and the sources list itself underneath.
      </p>
      <AICitationsShowcase />
    </main>
  );
}

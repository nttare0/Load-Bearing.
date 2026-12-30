import type { Metadata } from "next";
import { AICodeRunShowcase } from "@/components/ai-code-run-showcase";

export const metadata: Metadata = {
  title: "AI Code Run — components",
  alternates: { canonical: "/showcase/ai-code-run" },
  description:
    "The AICodeRun card from Kokonut UI, added to Load-Bearing: a code run that writes, runs, prints, charts, and answers — demo, controlled, and error states.",
};

/**
 * A living manual page for `components/ai-code-run.tsx`: three cards driven
 * three ways, each with the snippet that produces it.
 */
export default function AICodeRunShowcasePage() {
  return (
    <main className="mx-auto w-full max-w-[46rem] px-4 pt-[3.75rem] pb-20">
      <p className="text-center text-[0.6875rem] tracking-[0.14em] text-[var(--to-ink-3)] uppercase">
        Components · Kokonut UI
      </p>
      <h1
        className="mt-2 text-center text-[2rem] leading-tight font-normal text-[var(--to-ink)]"
        style={{ fontFamily: "var(--to-font-serif)" }}
      >
        AI Code Run
      </h1>
      <p className="mx-auto mt-2 max-w-[34rem] text-center text-sm leading-relaxed text-[var(--to-ink-2)]">
        A code run drawn honestly: the script streams in, the active line
        walks down it, the output prints, the chart grows, and the answer
        lands — or it fails on the exact line that broke.
      </p>
      <AICodeRunShowcase />
    </main>
  );
}

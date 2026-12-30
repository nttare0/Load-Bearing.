import type { Metadata } from "next";
import { AIConnectShowcase } from "@/components/ai-connect-showcase";

export const metadata: Metadata = {
  title: "AI Connect — components",
  alternates: { canonical: "/showcase/ai-connect" },
  description:
    "The AIConnect card from Kokonut UI, added to Load-Bearing: a tool call that stops, asks for access to another app, and picks back up once the person connects it.",
};

/**
 * A living manual page for `components/ai-connect.tsx`: the self-playing
 * demo, the card driven by an external status, and a Load-Bearing card
 * whose connect really reads the pull-request feed.
 */
export default function AIConnectShowcasePage() {
  return (
    <main className="mx-auto w-full max-w-[46rem] px-4 pt-[3.75rem] pb-20">
      <p className="text-center text-[0.6875rem] tracking-[0.14em] text-[var(--to-ink-3)] uppercase">
        Components · Kokonut UI
      </p>
      <h1
        className="mt-2 text-center text-[2rem] leading-tight font-normal text-[var(--to-ink)]"
        style={{ fontFamily: "var(--to-font-serif)" }}
      >
        AI Connect
      </h1>
      <p className="mx-auto mt-2 max-w-[34rem] text-center text-sm leading-relaxed text-[var(--to-ink-2)]">
        A tool call that stops and asks first: the band shows the call
        waiting, the card names the access it needs — and what it will not
        touch — and once you connect, the call picks up where it stopped.
      </p>
      <AIConnectShowcase />
    </main>
  );
}

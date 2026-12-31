import type { Metadata } from "next";
import { AIAttachmentShowcase } from "@/components/ai-attachment-showcase";

export const metadata: Metadata = {
  title: "AI Attachment — components",
  alternates: { canonical: "/showcase/ai-attachment" },
  description:
    "The AIAttachment card from Kokonut UI, already in Load-Bearing's thread: a file uploads, reads page by page, and answers with page citations — demo, controlled, error, and thread states.",
};

/**
 * A living manual page for `components/ai-attachment.tsx` — the Kokonut
 * component the thread already renders sent files with.
 */
export default function AIAttachmentShowcasePage() {
  return (
    <main className="mx-auto w-full max-w-[46rem] px-4 pt-[3.75rem] pb-20">
      <p className="text-center text-[0.6875rem] tracking-[0.14em] text-[var(--to-ink-3)] uppercase">
        Components · Kokonut UI
      </p>
      <h1
        className="mt-2 text-center text-[2rem] leading-tight font-normal text-[var(--to-ink)]"
        style={{ fontFamily: "var(--to-font-serif)" }}
      >
        AI Attachment
      </h1>
      <p className="mx-auto mt-2 max-w-[34rem] text-center text-sm leading-relaxed text-[var(--to-ink-2)]">
        A file on its way up and being read: the chip fills, the pages turn,
        and the answer cites the exact page it came from.
      </p>
      <AIAttachmentShowcase />
    </main>
  );
}

import Link from "next/link";
import { ArrowLeft, TriangleAlert } from "lucide-react";
import { SiteFooter } from "@/components/SiteFooter";

/**
 * The shell both legal pages use.
 *
 * The note at the top is not decoration. Nothing on this site collects an account, a card,
 * or an address, and the text below describes that honestly — but it is written
 * by an engineer describing software, not by a lawyer, and it says so at the top
 * rather than in a footnote.
 */
export function LegalPage({
  title,
  updated,
  summary,
  sections,
}: {
  title: string;
  updated: string;
  summary: string;
  sections: { heading: string; body: string[] }[];
}) {
  return (
    <div className="mx-auto flex w-full max-w-[40rem] flex-col px-[1rem] pb-[3rem] pt-[1rem]">
      <Link
        href="/"
        className="mb-[0.75rem] flex w-fit items-center gap-[0.25rem] text-[0.75rem] text-ink-3 hover:text-foreground"
      >
        <ArrowLeft aria-hidden className="size-3.5" />
        Back to the workspace
      </Link>

      <header className="mb-[1rem] flex flex-col gap-[0.375rem]">
        <h1 className="lb-serif text-[1.625rem] leading-[1.1] text-foreground">{title}</h1>
        <p className="text-[0.75rem] text-ink-3">Last updated {updated}</p>
      </header>

      <div className="mb-[1rem] flex gap-[0.625rem] rounded-[var(--to-radius-sm)] border-l-2 border-[var(--to-warning)] bg-[var(--to-surface-2)] px-[0.75rem] py-[0.625rem]">
        <TriangleAlert aria-hidden className="mt-[0.125rem] size-4 shrink-0 text-[var(--to-warning)]" />
        <p className="text-[0.8125rem] leading-[1.55] text-ink-2">
          <strong className="font-medium text-foreground">Draft — not legal advice.</strong>{" "}
          This page describes how the software actually behaves and has not been reviewed by a
          lawyer. Review it, and add the operator&apos;s real name, address and contact details
          where marked, before you rely on it.
        </p>
      </div>

      <p className="mb-[1rem] text-[0.875rem] leading-[1.6] text-ink-2">{summary}</p>

      <div className="flex flex-col gap-[1.25rem]">
        {sections.map((section) => (
          <section key={section.heading} className="border-t border-[var(--to-border)] pt-[0.875rem]">
            <h2 className="text-[0.9375rem] font-medium leading-[1.4] text-foreground">
              {section.heading}
            </h2>
            {section.body.map((paragraph) => (
              <p key={paragraph} className="mt-[0.375rem] text-[0.875rem] leading-[1.65] text-ink-2">
                {paragraph}
              </p>
            ))}
          </section>
        ))}
      </div>

      <p className="mt-[1rem] text-[0.75rem] leading-[1.6] text-ink-3">
        Questions about this page: replace this line with the operator&apos;s real contact details
        before launch.
      </p>

      <SiteFooter className="mt-[0.5rem]" />
    </div>
  );
}

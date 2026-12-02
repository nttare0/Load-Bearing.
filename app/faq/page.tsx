import { ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { Breadcrumbs } from "@/components/site/breadcrumbs";
import { PageShell } from "@/components/site/page-shell";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { FAQ } from "@/lib/arena/content/faq";
import { pageMetadata } from "@/lib/metadata";

export const metadata: Metadata = pageMetadata({
  title: "FAQ",
  description:
    "How votes become rankings, what happens to your conversations, and how battle, side by side and direct modes work.",
  path: "/faq",
  kicker: "FAQ",
});

export default function FaqPage() {
  return (
    <PageShell>
      <div className="page-wrap py-8 md:py-12">
        <Breadcrumbs items={[{ href: "/", label: "Home" }, { label: "FAQ" }]} />

        <header className="prose-wrap mt-6">
          <h1 className="font-display text-3xl sm:text-4xl md:text-5xl">{FAQ.title}</h1>
          <p className="mt-3 text-lg text-ink-2">{FAQ.lede}</p>
        </header>

        <nav aria-label="FAQ sections" className="mt-6">
          <ul className="flex flex-wrap gap-2">
            {FAQ.sections.map((section) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="inline-block rounded-full border border-line bg-surface px-3 py-1.5 text-sm text-ink-2 hover:bg-surface-2 hover:text-ink"
                >
                  {section.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="mt-10 max-w-3xl space-y-12">
          {FAQ.sections.map((section) => (
            <section key={section.id} aria-labelledby={section.id}>
              <h2 id={section.id} className="font-display text-2xl">
                {section.title}
              </h2>
              <Accordion type="single" collapsible className="mt-3">
                {section.items.map((item, index) => (
                  <AccordionItem key={item.q} value={`${section.id}-${index}`}>
                    <AccordionTrigger className="text-left text-base">{item.q}</AccordionTrigger>
                    <AccordionContent>
                      {item.a.map((paragraph) => (
                        <p key={paragraph} className="mb-2 text-ink-2">
                          {paragraph}
                        </p>
                      ))}
                      {item.link ? (
                        item.link.external ? (
                          <a
                            href={item.link.href}
                            className="inline-flex items-center gap-1 text-sm text-ink underline underline-offset-4"
                            rel="noopener noreferrer"
                            target="_blank"
                          >
                            {item.link.label}
                            <ArrowUpRight className="size-3.5" aria-hidden="true" />
                          </a>
                        ) : (
                          <Link href={item.link.href} className="text-sm text-ink underline underline-offset-4">
                            {item.link.label}
                          </Link>
                        )
                      ) : null}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </section>
          ))}
        </div>
      </div>
    </PageShell>
  );
}

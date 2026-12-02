import { Breadcrumbs } from "@/components/site/breadcrumbs";
import { PageShell } from "@/components/site/page-shell";
import type { LegalDocument as LegalDocumentType } from "@/lib/arena/content/legal";

/**
 * The frame for the three legal pages. The notice at the top says plainly that
 * the text is a placeholder, so the page cannot be mistaken for real terms.
 */
export function LegalDocument({ document }: { document: LegalDocumentType }) {
  return (
    <PageShell>
      <div className="page-wrap py-8 md:py-12">
        <Breadcrumbs items={[{ href: "/", label: "Home" }, { label: document.title }]} />

        <header className="prose-wrap mt-6">
          <h1 className="font-display text-3xl sm:text-4xl">{document.title}</h1>
          <p className="mt-3 text-lg text-ink-2">{document.lede}</p>
        </header>

        <p role="note" className="prose-wrap mt-6 rounded-lg border border-line bg-highlight-soft p-4 text-sm text-ink">
          {document.notice}
        </p>

        <div className="prose-wrap mt-8 space-y-8">
          {document.sections.map((section) => (
            <section key={section.id} aria-labelledby={section.id}>
              <h2 id={section.id} className="text-xl font-semibold">
                {section.title}
              </h2>
              {section.body.map((paragraph) => (
                <p key={paragraph} className="mt-2 text-ink-2">
                  {paragraph}
                </p>
              ))}
            </section>
          ))}
        </div>
      </div>
    </PageShell>
  );
}

import { Breadcrumbs } from "@/components/site/breadcrumbs";
import { PageShell } from "@/components/site/page-shell";
import type { ChangelogEntry } from "@/lib/arena/content/changelog";
import { formatDate } from "@/lib/arena/format";

type Document = { title: string; lede: string; note: string; entries: readonly ChangelogEntry[] };

/** The two changelog pages share this layout: a dated list, newest first. */
export function Changelog({ document }: { document: Document }) {
  return (
    <PageShell>
      <div className="page-wrap py-8 md:py-12">
        <Breadcrumbs items={[{ href: "/blog", label: "Blog" }, { label: document.title }]} />

        <header className="prose-wrap mt-6">
          <h1 className="font-display text-3xl sm:text-4xl">{document.title}</h1>
          <p className="mt-3 text-lg text-ink-2">{document.lede}</p>
          <p className="mt-3 text-sm text-ink-3">{document.note}</p>
        </header>

        <ol className="prose-wrap mt-10 space-y-8">
          {document.entries.map((entry) => (
            <li key={entry.date} className="border-l-2 border-line-strong pl-4">
              <h2 className="text-base font-semibold">
                <time dateTime={entry.date}>{formatDate(entry.date)}</time>
              </h2>
              <ul className="mt-2 space-y-2 text-sm text-ink-2">
                {entry.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </div>
    </PageShell>
  );
}

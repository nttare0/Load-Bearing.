import type { Metadata } from "next";

import { Breadcrumbs } from "@/components/site/breadcrumbs";
import { PageShell } from "@/components/site/page-shell";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SIGNALS } from "@/lib/arena/content/signals";
import { formatDate } from "@/lib/arena/format";
import { pageMetadata } from "@/lib/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Agent Arena Signal Definitions",
  description:
    "What each Agent Arena index and signal measures: task completion, praise vs complaint, steerability, bash reliability, and the three alignment signals.",
  path: "/resources/agent-arena-signals",
  kicker: "Resources",
});

export default function SignalsPage() {
  return (
    <PageShell>
      <div className="page-wrap py-8 md:py-12">
        <Breadcrumbs items={[{ href: "/leaderboard/agent", label: "Agent Arena" }, { label: "Signal definitions" }]} />

        <header className="prose-wrap mt-6">
          <h1 className="font-display text-3xl sm:text-4xl">{SIGNALS.title}</h1>
          <p className="mt-3 text-lg text-ink-2">{SIGNALS.lede}</p>
          <p className="mt-2 text-sm text-ink-3">Last updated {formatDate(SIGNALS.updated)}.</p>
          {SIGNALS.intro.map((paragraph) => (
            <p key={paragraph} className="mt-4 text-ink-2">
              {paragraph}
            </p>
          ))}
        </header>

        <section aria-labelledby="indexes" className="mt-12">
          <h2 id="indexes" className="text-xl font-semibold">
            {SIGNALS.indexes.title}
          </h2>

          <h3 className="mt-6 text-base font-semibold">Topline</h3>
          <ul className="mt-3 grid gap-4 sm:grid-cols-2">
            {SIGNALS.indexes.topline.map((index) => (
              <li key={index.name} className="rounded-lg border border-line bg-surface p-5">
                <h4 className="font-display text-lg">{index.name}</h4>
                <p className="mt-2 text-sm text-ink-2">{index.measures}</p>
                <p className="mt-2 text-xs text-ink-3">Signals: {index.signals}</p>
              </li>
            ))}
          </ul>

          <h3 className="mt-8 text-base font-semibold">Focused indexes</h3>
          <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SIGNALS.indexes.focused.map((index) => (
              <li key={index.name} className="rounded-lg border border-line bg-surface p-4">
                <h4 className="text-base font-semibold">{index.name}</h4>
                <p className="mt-1 text-sm text-ink-2">{index.measures}</p>
                <p className="mt-2 text-xs text-ink-3">Signals: {index.signals}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="scoring" className="prose-wrap mt-12">
          <h2 id="scoring" className="text-xl font-semibold">
            {SIGNALS.scoring.title}
          </h2>
          {SIGNALS.scoring.body.map((paragraph) => (
            <p key={paragraph} className="mt-3 text-ink-2">
              {paragraph}
            </p>
          ))}
        </section>

        <section aria-labelledby="capability" className="mt-12">
          <h2 id="capability" className="text-xl font-semibold">
            {SIGNALS.capability.title}
          </h2>
          <div className="mt-4 max-w-3xl space-y-4">
            {SIGNALS.capability.items.map((signal) => (
              <article key={signal.name} className="rounded-lg border border-line bg-surface p-5">
                <h3 className="text-lg font-semibold">{signal.name}</h3>
                {"note" in signal && signal.note ? <p className="mt-1 text-xs text-ink-3">{signal.note}</p> : null}
                {signal.body.map((paragraph) => (
                  <p key={paragraph} className="mt-2 text-sm text-ink-2">
                    {paragraph}
                  </p>
                ))}
                {"table" in signal && signal.table ? (
                  <div className="mt-4 rounded-md border border-line">
                    <Table>
                      <TableCaption className="sr-only">How steering effort is scored for {signal.name}.</TableCaption>
                      <TableHeader>
                        <TableRow>
                          <TableHead scope="col">What happens</TableHead>
                          <TableHead scope="col">Steering effort</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {signal.table.map(([what, effort]) => (
                          <TableRow key={what}>
                            <TableCell className="whitespace-normal">{what}</TableCell>
                            <TableCell className="font-medium">{effort}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        </section>

        <section aria-labelledby="alignment" className="mt-12">
          <h2 id="alignment" className="text-xl font-semibold">
            {SIGNALS.alignment.title}
          </h2>
          <div className="mt-4 max-w-3xl space-y-4">
            {SIGNALS.alignment.items.map((signal) => (
              <article key={signal.name} className="rounded-lg border border-line bg-surface p-5">
                <h3 className="text-lg font-semibold">{signal.name}</h3>
                {signal.body.map((paragraph) => (
                  <p key={paragraph} className="mt-2 text-sm text-ink-2">
                    {paragraph}
                  </p>
                ))}
              </article>
            ))}
          </div>
        </section>
      </div>
    </PageShell>
  );
}

import { ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";

import { Breadcrumbs } from "@/components/site/breadcrumbs";
import { PageShell } from "@/components/site/page-shell";
import { Button } from "@/components/ui/button";
import { CAREERS } from "@/lib/arena/content/careers";
import { pageMetadata } from "@/lib/metadata";
import { SOURCE_URL } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  title: "Careers",
  description: "Help build the place where the AI frontier is measured. What the team values, the teams you could join, and where the open roles are listed.",
  path: "/careers",
  kicker: "Company",
});

export default function CareersPage() {
  return (
    <PageShell>
      <div className="page-wrap py-8 md:py-12">
        <Breadcrumbs items={[{ href: "/company/about", label: "About" }, { label: "Careers" }]} />

        <header className="prose-wrap mt-6">
          <h1 className="font-display text-3xl sm:text-4xl md:text-5xl">{CAREERS.title}</h1>
          <p className="mt-3 text-lg text-ink-2">{CAREERS.lede}</p>
          {CAREERS.intro.map((paragraph) => (
            <p key={paragraph} className="mt-4 text-ink-2">
              {paragraph}
            </p>
          ))}
        </header>

        <section aria-labelledby="values" className="mt-12">
          <h2 id="values" className="text-xl font-semibold">
            {CAREERS.values.title}
          </h2>
          <ul className="mt-4 grid gap-4 sm:grid-cols-2">
            {CAREERS.values.items.map((value) => (
              <li key={value.title} className="rounded-lg border border-line bg-surface p-5">
                <h3 className="text-base font-semibold">{value.title}</h3>
                <p className="mt-2 text-sm text-ink-2">{value.body}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="teams" className="mt-12">
          <h2 id="teams" className="text-xl font-semibold">
            {CAREERS.teams.title}
          </h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {CAREERS.teams.items.map((team) => (
              <li key={team} className="rounded-full border border-line bg-surface px-3 py-1.5 text-sm text-ink-2">
                {team}
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="openings" className="mt-12 rounded-lg border border-line bg-surface p-6">
          <h2 id="openings" className="font-display text-2xl">
            {CAREERS.openings.title}
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-ink-2">{CAREERS.openings.body}</p>
          <Button asChild className="mt-4">
            <a href={`${SOURCE_URL}/careers`} rel="noopener noreferrer" target="_blank">
              {CAREERS.openings.cta}
              <ArrowUpRight aria-hidden="true" />
            </a>
          </Button>
        </section>
      </div>
    </PageShell>
  );
}

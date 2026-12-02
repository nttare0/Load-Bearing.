import type { Metadata } from "next";
import Link from "next/link";

import { Breadcrumbs } from "@/components/site/breadcrumbs";
import { LinkList } from "@/components/site/link-list";
import { PageShell } from "@/components/site/page-shell";
import { Button } from "@/components/ui/button";
import { ABOUT } from "@/lib/arena/content/about";
import { pageMetadata } from "@/lib/metadata";

export const metadata: Metadata = pageMetadata({
  title: "About",
  description: "Arena is where the AI frontier is measured by the people who use it: the mission, the story, and the funding behind the platform.",
  path: "/company/about",
  kicker: "Company",
});

export default function AboutPage() {
  return (
    <PageShell>
      <div className="page-wrap py-8 md:py-12">
        <Breadcrumbs items={[{ href: "/", label: "Home" }, { label: "About" }]} />

        <header className="prose-wrap mt-6">
          <h1 className="font-display text-3xl sm:text-4xl md:text-5xl">{ABOUT.title}</h1>
          <p className="mt-3 text-lg text-ink-2">{ABOUT.lede}</p>
        </header>

        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          <section aria-labelledby="mission" className="rounded-lg border border-line bg-surface p-6">
            <h2 id="mission" className="text-xs font-semibold tracking-wide text-ink-3 uppercase">
              {ABOUT.mission.title}
            </h2>
            <p className="font-display mt-2 text-2xl">{ABOUT.mission.body}</p>
          </section>
          <section aria-labelledby="vision" className="rounded-lg border border-line bg-surface p-6">
            <h2 id="vision" className="text-xs font-semibold tracking-wide text-ink-3 uppercase">
              {ABOUT.vision.title}
            </h2>
            <p className="font-display mt-2 text-2xl">{ABOUT.vision.body}</p>
          </section>
        </div>

        <section aria-labelledby="story" className="prose-wrap mt-12">
          <h2 id="story" className="font-display text-2xl">
            {ABOUT.story.title}
          </h2>
          {ABOUT.story.body.map((paragraph) => (
            <p key={paragraph} className="mt-3 text-ink-2">
              {paragraph}
            </p>
          ))}
        </section>

        <section aria-labelledby="timeline" className="mt-12">
          <h2 id="timeline" className="text-xl font-semibold">
            Timeline
          </h2>
          <ol className="mt-4 grid gap-4 sm:grid-cols-3">
            {ABOUT.timeline.map((entry) => (
              <li key={entry.year} className="rounded-lg border border-line bg-surface p-4">
                <p className="num text-sm font-semibold text-ink-3">{entry.year}</p>
                <p className="mt-1 text-sm text-ink-2">{entry.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="funding" className="mt-12">
          <h2 id="funding" className="text-xl font-semibold">
            {ABOUT.funding.title}
          </h2>
          <p className="mt-1 text-sm text-ink-3">{ABOUT.funding.note}</p>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2">
            {ABOUT.funding.rounds.map((round) => (
              <div key={round.label} className="rounded-lg border border-line bg-surface p-4">
                <dt className="text-sm font-semibold">
                  {round.label} <span className="font-normal text-ink-3">· {round.date}</span>
                </dt>
                <dd className="mt-1 text-sm text-ink-2">{round.detail}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="community" className="mt-12">
          <h2 id="community" className="text-xl font-semibold">
            {ABOUT.community.title}
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-ink-2">{ABOUT.community.body}</p>
          <LinkList links={ABOUT.community.links} />
          <div className="mt-6 flex flex-wrap gap-2">
            <Button asChild>
              <Link href="/careers">Careers</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/blog">Read the blog</Link>
            </Button>
          </div>
        </section>
      </div>
    </PageShell>
  );
}

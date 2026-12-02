import type { Metadata } from "next";
import Link from "next/link";

import { LinkList } from "@/components/site/link-list";
import { PageShell } from "@/components/site/page-shell";
import { Button } from "@/components/ui/button";
import { HOW_IT_WORKS } from "@/lib/arena/content/how-it-works";
import { pageMetadata } from "@/lib/metadata";

export const metadata: Metadata = pageMetadata({
  title: "How it works",
  description: "How your votes power transparent AI progress: write a prompt, compare two anonymous answers, vote, and see the models revealed.",
  path: "/how-it-works",
  kicker: "How it works",
});

export default function HowItWorksPage() {
  return (
    <PageShell>
      <div className="page-wrap py-8 md:py-12">
        <header className="prose-wrap">
          <h1 className="font-display text-3xl sm:text-4xl md:text-5xl">{HOW_IT_WORKS.title}</h1>
          <p className="mt-3 text-lg text-ink-2">{HOW_IT_WORKS.lede}</p>
        </header>

        <section aria-labelledby="steps" className="mt-10">
          <h2 id="steps" className="sr-only">
            The four steps
          </h2>
          <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {HOW_IT_WORKS.steps.map((step, index) => (
              <li key={step.title} className="rounded-lg border border-line bg-surface p-5">
                <span className="num inline-flex size-8 items-center justify-center rounded-full bg-ink text-sm font-semibold text-primary-foreground">
                  {index + 1}
                </span>
                <h3 className="mt-3 text-lg font-semibold">{step.title}</h3>
                <p className="mt-2 text-sm text-ink-2">{step.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <div className="mt-12 grid gap-6 lg:grid-cols-2">
          <section aria-labelledby="transparency" className="rounded-lg border border-line bg-surface p-6">
            <h2 id="transparency" className="font-display text-2xl">
              {HOW_IT_WORKS.transparency.title}
            </h2>
            {HOW_IT_WORKS.transparency.body.map((paragraph) => (
              <p key={paragraph} className="mt-3 text-sm text-ink-2">
                {paragraph}
              </p>
            ))}
            <LinkList links={HOW_IT_WORKS.transparency.links} />
          </section>

          <section aria-labelledby="research" className="rounded-lg border border-line bg-surface p-6">
            <h2 id="research" className="font-display text-2xl">
              {HOW_IT_WORKS.research.title}
            </h2>
            {HOW_IT_WORKS.research.body.map((paragraph) => (
              <p key={paragraph} className="mt-3 text-sm text-ink-2">
                {paragraph}
              </p>
            ))}
            <LinkList links={HOW_IT_WORKS.research.links} />
          </section>
        </div>

        <section aria-labelledby="next" className="mt-12">
          <h2 id="next" className="text-xl font-semibold">
            Try it
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-ink-2">
            The app shell in this clone is a static interface: the composer works, but no model answers. The leaderboards carry
            the captured results.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button asChild>
              <Link href="/chat">Open the arena</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/leaderboard">See the leaderboards</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/faq">Read the FAQ</Link>
            </Button>
          </div>
        </section>
      </div>
    </PageShell>
  );
}

import type { Metadata } from "next";
import Link from "next/link";

import { PageShell } from "@/components/site/page-shell";
import { Button } from "@/components/ui/button";

/**
 * The confirmation page a form submission lands on. It is not a destination,
 * so it is kept out of the sitemap and out of search results.
 */
export const metadata: Metadata = {
  title: "Thank you",
  description: "Confirmation that a form was submitted.",
  robots: { index: false, follow: false },
};

export default function ThankYouPage() {
  return (
    <PageShell>
      <div className="page-wrap py-16 md:py-24">
        <div className="prose-wrap">
          <p className="text-xs font-semibold tracking-wide text-ink-3 uppercase">Submitted</p>
          <h1 className="font-display mt-2 text-3xl sm:text-4xl">Thank you</h1>
          <p className="mt-3 text-lg text-ink-2">The form was submitted and the address passed validation.</p>
          <p className="mt-3 text-sm text-ink-2">
            This clone has no mailing list behind it: nothing was stored and no email was sent. In a live deployment this
            page confirms what happened and what happens next.
          </p>
          <h2 className="mt-8 text-base font-semibold">What next</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button asChild>
              <Link href="/leaderboard">See the leaderboards</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/blog">Read the blog</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/">Go home</Link>
            </Button>
          </div>
        </div>
      </div>
    </PageShell>
  );
}

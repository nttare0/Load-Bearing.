import Link from "next/link";

import { PageShell } from "@/components/site/page-shell";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <PageShell>
      <div className="page-wrap py-16 text-center md:py-24">
        <p className="num text-sm font-semibold text-ink-3">404</p>
        <h1 className="font-display mx-auto mt-2 max-w-xl text-3xl sm:text-4xl">This page does not exist</h1>
        <p className="mx-auto mt-3 max-w-md text-ink-2">
          The link may be out of date, or the address may have a typo. The leaderboards and the blog are a good place to pick
          up again.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button asChild>
            <Link href="/">Go home</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/leaderboard">Leaderboards</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/blog">Blog</Link>
          </Button>
        </div>
      </div>
    </PageShell>
  );
}

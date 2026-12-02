import Link from "next/link";

import { Wordmark } from "@/components/site/wordmark";
import { FOOTER_NAV } from "@/lib/nav";
import { CONTACT_EMAIL, SNAPSHOT_DATE, SOURCE_URL } from "@/lib/site";
import { formatDate } from "@/lib/arena/format";

/**
 * The footer for content pages. It carries the legal links, the snapshot
 * notice, and the contact line — a clearly marked placeholder until a real
 * address is configured, never an invented one.
 */
export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="page-wrap py-12">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-6">
          <div className="sm:col-span-2 lg:col-span-2">
            <Wordmark />
            <p className="mt-3 max-w-sm text-sm text-ink-3">
              An independent, static clone of the Arena site: the same pages and structure, with original copy and no live
              models.
            </p>
            <p className="mt-4 text-sm text-ink-3">
              Contact:{" "}
              {CONTACT_EMAIL ? (
                <a className="text-ink underline underline-offset-4" href={`mailto:${CONTACT_EMAIL}`}>
                  {CONTACT_EMAIL}
                </a>
              ) : (
                <span className="rounded-sm bg-highlight-soft px-1.5 py-0.5 text-ink">
                  placeholder — set NEXT_PUBLIC_CONTACT_EMAIL
                </span>
              )}
            </p>
          </div>

          {FOOTER_NAV.map((group) => (
            <nav key={group.title} aria-labelledby={`footer-${group.title.toLowerCase()}`}>
              <h2 id={`footer-${group.title.toLowerCase()}`} className="text-xs font-semibold tracking-wide text-ink-3 uppercase">
                {group.title}
              </h2>
              <ul className="mt-3 space-y-2 text-sm">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="text-ink-2 hover:text-ink hover:underline hover:underline-offset-4">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-line pt-6 text-xs text-ink-3 sm:flex-row sm:items-center sm:justify-between">
          <p>
            Leaderboard figures and blog dates are a snapshot captured on {formatDate(SNAPSHOT_DATE)} from{" "}
            <a
              href={SOURCE_URL}
              className="text-ink-2 underline underline-offset-4"
              rel="noopener noreferrer"
              target="_blank"
            >
              arena.ai
            </a>
            .
          </p>
          <p>Not affiliated with Arena.</p>
        </div>
      </div>
    </footer>
  );
}

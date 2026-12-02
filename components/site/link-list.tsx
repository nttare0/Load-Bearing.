import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

type Item = { readonly label: string; readonly href: string; readonly external?: boolean };

/** A list of links; external ones open in a new tab and say so with an icon. */
export function LinkList({ links }: { links: readonly Item[] }) {
  return (
    <ul className="mt-3 space-y-2 text-sm">
      {links.map((link) => (
        <li key={link.href}>
          {link.external ? (
            <a
              href={link.href}
              className="inline-flex items-center gap-1 text-ink underline underline-offset-4"
              rel="noopener noreferrer"
              target="_blank"
            >
              {link.label}
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </a>
          ) : (
            <Link href={link.href} className="text-ink underline underline-offset-4">
              {link.label}
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}

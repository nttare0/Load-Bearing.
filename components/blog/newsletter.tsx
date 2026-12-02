import Link from "next/link";

import { NewsletterForm } from "@/components/site/newsletter-form";
import { BLOG_CATEGORIES, CATEGORY_LABEL } from "@/lib/arena/posts";
import { cn } from "@/lib/utils";

/** The category strip above the post grid. Each category is a URL of its own. */
export function CategoryTabs({ current }: { current?: string }) {
  const items = [{ href: "/blog", label: "All", active: !current }, ...BLOG_CATEGORIES.map((category) => ({
    href: `/blog/category/${category}`,
    label: CATEGORY_LABEL[category],
    active: category === current,
  }))];

  return (
    <nav aria-label="Blog categories">
      <ul className="flex flex-wrap gap-2">
        {items.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={item.active ? "page" : undefined}
              className={cn(
                "inline-block rounded-full border px-3 py-1.5 text-sm transition-colors",
                item.active
                  ? "border-ink bg-ink text-primary-foreground"
                  : "border-line bg-surface text-ink-2 hover:bg-surface-2 hover:text-ink"
              )}
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** The newsletter block that closes the blog listing. */
export function Newsletter() {
  return (
    <section aria-labelledby="newsletter" className="rounded-lg border border-line bg-surface p-6 sm:p-8">
      <h2 id="newsletter" className="font-display text-2xl">
        Get the research notes
      </h2>
      <p className="mt-2 max-w-xl text-sm text-ink-2">
        New leaderboards, methodology notes and product launches, as the source publishes them. This clone has no mailing
        list behind the form: submitting it shows the confirmation page and stores nothing.
      </p>
      <div className="mt-4">
        <NewsletterForm />
      </div>
    </section>
  );
}

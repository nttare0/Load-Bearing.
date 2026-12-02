import type { Metadata } from "next";

import { CategoryTabs, Newsletter } from "@/components/blog/newsletter";
import { FeaturedPost, PostGrid } from "@/components/blog/post-card";
import { PageShell } from "@/components/site/page-shell";
import { featuredPost, postsWithCovers, sortedPosts } from "@/lib/arena/posts";
import { pageMetadata } from "@/lib/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Blog",
  description:
    "Research notes, product launches and news from the Arena team. Every post in the source's blog sitemap, newest first.",
  path: "/blog",
  kicker: "Blog",
});

export default function BlogIndexPage() {
  const all = sortedPosts();
  const featured = featuredPost();
  const rest = all.filter((post) => post.slug !== featured.slug);

  return (
    <PageShell>
      <div className="page-wrap py-8 md:py-12">
        <header>
          <h1 className="font-display text-3xl sm:text-4xl md:text-5xl">Blog</h1>
          <p className="mt-3 max-w-2xl text-lg text-ink-2">
            Research notes, product launches and news. {all.length} posts, newest first.
          </p>
          <div className="mt-6">
            <CategoryTabs />
          </div>
        </header>

        <section aria-labelledby="featured-heading" className="mt-8">
          <h2 id="featured-heading" className="sr-only">
            Featured post
          </h2>
          <FeaturedPost post={postsWithCovers([featured])[0]} />
        </section>

        <section aria-labelledby="all-posts" className="mt-12">
          <h2 id="all-posts" className="text-xl font-semibold">
            All posts
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-ink-2">
            Posts marked “listing entry not captured” have a URL and a date, but this clone has none of their text.
          </p>
          <div className="mt-4">
            <PostGrid posts={postsWithCovers(rest)} />
          </div>
        </section>

        <div className="mt-14">
          <Newsletter />
        </div>
      </div>
    </PageShell>
  );
}

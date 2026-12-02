import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CategoryTabs, Newsletter } from "@/components/blog/newsletter";
import { PostGrid } from "@/components/blog/post-card";
import { Breadcrumbs, type Crumb } from "@/components/site/breadcrumbs";
import { PageShell } from "@/components/site/page-shell";
import { BLOG_CATEGORIES, CATEGORY_LABEL, postsInCategory, postsWithCovers, type BlogCategory } from "@/lib/arena/posts";
import { pageMetadata } from "@/lib/metadata";

export const dynamicParams = false;

export function generateStaticParams() {
  return BLOG_CATEGORIES.map((category) => ({ category }));
}

function isCategory(value: string): value is BlogCategory {
  return (BLOG_CATEGORIES as readonly string[]).includes(value);
}

type Params = Promise<{ category: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { category } = await params;
  if (!isCategory(category)) return {};
  const label = CATEGORY_LABEL[category];
  return pageMetadata({
    title: `${label} posts`,
    description: `Every ${label.toLowerCase()} post from the Arena blog: ${postsInCategory(category).length} posts, newest first.`,
    path: `/blog/category/${category}`,
    kicker: "Blog",
  });
}

export default async function BlogCategoryPage({ params }: { params: Params }) {
  const { category } = await params;
  if (!isCategory(category)) notFound();

  const posts = postsWithCovers(postsInCategory(category));
  const crumbs: Crumb[] = [{ href: "/blog", label: "Blog" }, { label: CATEGORY_LABEL[category] }];

  return (
    <PageShell>
      <div className="page-wrap py-8 md:py-12">
        <Breadcrumbs items={crumbs} />
        <header className="mt-6">
          <h1 className="font-display text-3xl sm:text-4xl">{CATEGORY_LABEL[category]}</h1>
          <p className="mt-2 text-lg text-ink-2">
            {posts.length} {posts.length === 1 ? "post" : "posts"}, newest first.
          </p>
          <div className="mt-6">
            <CategoryTabs current={category} />
          </div>
        </header>

        <section aria-labelledby="category-posts" className="mt-8">
          <h2 id="category-posts" className="sr-only">
            Posts in {CATEGORY_LABEL[category]}
          </h2>
          <PostGrid posts={posts} />
        </section>

        <div className="mt-14">
          <Newsletter />
        </div>
      </div>
    </PageShell>
  );
}

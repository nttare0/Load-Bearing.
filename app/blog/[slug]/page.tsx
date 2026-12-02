import { ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PostGrid } from "@/components/blog/post-card";
import { Breadcrumbs, type Crumb } from "@/components/site/breadcrumbs";
import { PageShell } from "@/components/site/page-shell";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/arena/format";
import {
  CATEGORY_LABEL,
  COVER_ALT,
  coverFor,
  getPost,
  POSTS,
  postDate,
  postsWithCovers,
  relatedPosts,
} from "@/lib/arena/posts";
import { pageMetadata } from "@/lib/metadata";
import { SOURCE_URL } from "@/lib/site";

export const dynamicParams = false;

export function generateStaticParams() {
  return POSTS.map((post) => ({ slug: post.slug }));
}

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) return {};

  const cover = coverFor(post);
  return pageMetadata({
    title: post.title,
    description: post.captured
      ? post.summary
      : `“${post.title}” is a post on the Arena blog. This clone has its URL and date but not the article text.`,
    path: `/blog/${post.slug}`,
    kicker: CATEGORY_LABEL[post.categories[0]],
    type: "article",
    publishedTime: post.date ? `${post.date}T00:00:00Z` : undefined,
    modifiedTime: post.updated ? `${post.updated}T00:00:00Z` : undefined,
    image: { url: cover, alt: COVER_ALT[cover] ?? "", width: 1200, height: 675 },
  });
}

export default async function BlogPostPage({ params }: { params: Params }) {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) notFound();

  const primary = post.categories[0];
  const crumbs: Crumb[] = [
    { href: "/blog", label: "Blog" },
    { href: `/blog/category/${primary}`, label: CATEGORY_LABEL[primary] },
    { label: post.title },
  ];
  const related = postsWithCovers(relatedPosts(post));
  const cover = coverFor(post);

  return (
    <PageShell>
      <article className="page-wrap py-8 md:py-12">
        <Breadcrumbs items={crumbs} />

        <header className="prose-wrap mt-6">
          <div className="flex flex-wrap gap-2">
            {post.categories.map((category) => (
              <Badge key={category} variant="secondary">
                {CATEGORY_LABEL[category]}
              </Badge>
            ))}
          </div>
          <h1 className="font-display mt-3 text-3xl sm:text-4xl">{post.title}</h1>
          <p className="mt-3 text-sm text-ink-3">
            {post.author} ·{" "}
            {post.date ? (
              <>
                Published <time dateTime={post.date}>{formatDate(post.date)}</time>
              </>
            ) : (
              <>
                Last modified <time dateTime={post.updated}>{formatDate(postDate(post))}</time>
              </>
            )}
          </p>
        </header>

        <figure className="mt-8 max-w-4xl overflow-hidden rounded-lg border border-line bg-surface">
          <Image
            src={cover}
            alt={COVER_ALT[cover] ?? ""}
            width={1200}
            height={675}
            sizes="(min-width: 1024px) 56rem, 92vw"
            priority
            className="h-auto w-full"
          />
        </figure>

        <div className="prose-wrap mt-8">
          {post.captured ? (
            <>
              <p className="text-lg text-ink-2">{post.summary}</p>
              {post.body.map((paragraph) => (
                <p key={paragraph} className="mt-4 text-base leading-relaxed text-ink">
                  {paragraph}
                </p>
              ))}
              <p className="mt-6 rounded-lg border border-line bg-surface p-4 text-sm text-ink-2">
                This clone captured the post’s title, date, author and categories. The summary and the paragraphs above are
                written in this clone’s own words; they are not the original article.
              </p>
            </>
          ) : (
            <div className="rounded-lg border border-line bg-highlight-soft p-4 text-sm text-ink">
              <p className="font-medium">The article text was not captured.</p>
              <p className="mt-1">
                This clone has the post’s URL and its last-modified date. The title is read from the URL and the category is a
                guess from the title. The line below is this clone’s own description, not the article’s.
              </p>
              <p className="mt-3 text-ink-2">{post.summary}</p>
            </div>
          )}

          <a
            href={`${SOURCE_URL}/blog/${post.slug}`}
            className="mt-6 inline-flex items-center gap-1 text-sm text-ink underline underline-offset-4"
            rel="noopener noreferrer"
            target="_blank"
          >
            Read the original on arena.ai
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </a>
        </div>

        {related.length > 0 ? (
          <section aria-labelledby="related" className="mt-14">
            <h2 id="related" className="text-xl font-semibold">
              Related posts
            </h2>
            <div className="mt-4">
              <PostGrid posts={related} />
            </div>
            <p className="mt-4 text-sm">
              <Link href="/blog" className="text-ink underline underline-offset-4">
                All posts
              </Link>
            </p>
          </section>
        ) : null}
      </article>
    </PageShell>
  );
}

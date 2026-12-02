import Image from "next/image";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/arena/format";
import { CATEGORY_LABEL, postDate, type PostWithCover } from "@/lib/arena/posts";

/**
 * A post in a grid. The cover is a real photograph credited in CREDITS.md;
 * `sizes` tells the image optimiser how wide the card is at each breakpoint so
 * it does not ship the full 1200px file to a phone.
 */
export function PostCard({ post }: { post: PostWithCover }) {
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-lg border border-line bg-surface">
      <Link href={`/blog/${post.slug}`} className="block aspect-[16/9] overflow-hidden bg-surface-2">
        <Image
          src={post.cover}
          alt={post.coverAlt}
          width={1200}
          height={675}
          sizes="(min-width: 1024px) 22rem, (min-width: 640px) 45vw, 92vw"
          className="h-full w-full object-cover"
        />
      </Link>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex flex-wrap items-center gap-2 text-xs text-ink-3">
          {post.categories.map((category) => (
            <Badge key={category} variant="secondary">
              {CATEGORY_LABEL[category]}
            </Badge>
          ))}
          <time dateTime={postDate(post)}>{formatDate(postDate(post))}</time>
        </div>
        <h3 className="mt-2 text-base leading-snug font-semibold">
          <Link href={`/blog/${post.slug}`} className="hover:underline hover:underline-offset-4">
            {post.title}
          </Link>
        </h3>
        <p className="mt-2 flex-1 text-sm text-ink-2">{post.captured ? post.summary : "Listing entry not captured."}</p>
        <p className="mt-3 text-xs text-ink-3">{post.author}</p>
      </div>
    </article>
  );
}

export function PostGrid({ posts }: { posts: PostWithCover[] }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {posts.map((post) => (
        <li key={post.slug} className="flex">
          <div className="flex w-full">
            <PostCard post={post} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** The lead story: the same card, with the photograph beside the text on wide screens. */
export function FeaturedPost({ post }: { post: PostWithCover }) {
  return (
    <article className="overflow-hidden rounded-lg border border-line bg-surface lg:grid lg:grid-cols-2">
      <Link href={`/blog/${post.slug}`} className="block aspect-[16/9] overflow-hidden bg-surface-2 lg:aspect-auto lg:h-full">
        <Image
          src={post.cover}
          alt={post.coverAlt}
          width={1200}
          height={675}
          sizes="(min-width: 1024px) 40rem, 92vw"
          priority
          className="h-full w-full object-cover"
        />
      </Link>
      <div className="flex flex-col justify-center p-6 lg:p-8">
        <div className="flex flex-wrap items-center gap-2 text-xs text-ink-3">
          <Badge>Featured</Badge>
          {post.categories.map((category) => (
            <Badge key={category} variant="secondary">
              {CATEGORY_LABEL[category]}
            </Badge>
          ))}
          <time dateTime={postDate(post)}>{formatDate(postDate(post))}</time>
        </div>
        <h2 className="font-display mt-3 text-2xl sm:text-3xl">
          <Link href={`/blog/${post.slug}`} className="hover:underline hover:underline-offset-4">
            {post.title}
          </Link>
        </h2>
        <p className="mt-3 text-base text-ink-2">{post.summary}</p>
        <p className="mt-4 text-sm text-ink-3">{post.author}</p>
      </div>
    </article>
  );
}

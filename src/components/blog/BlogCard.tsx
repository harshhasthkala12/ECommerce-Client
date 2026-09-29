import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Heart } from "lucide-react";
import type { BlogListItem } from "@/types";
import { formatDate } from "@/utils";

const FALLBACK_IMAGE = "/images/utils/no-image.jpg";

export function BlogCard({
  blog,
  priority = false,
}: {
  blog: BlogListItem;
  priority?: boolean;
}) {
  return (
    <article className="group flex min-w-0 flex-col">
      <Link
        href={`/blog/${blog.slug}`}
        className="focus-visible:ring-ring block rounded-2xl focus-visible:ring-2 focus-visible:ring-offset-4 focus-visible:outline-none"
        aria-label={`Read ${blog.title}`}
      >
        <div className="bg-muted relative aspect-[16/10] overflow-hidden rounded-2xl">
          <Image
            src={blog.coverImage.url || FALLBACK_IMAGE}
            alt={blog.coverImage.altText || blog.title}
            fill
            priority={priority}
            sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 33vw"
            className="object-cover transition-transform duration-500 group-hover:scale-[1.035]"
          />
        </div>
      </Link>

      <div className="flex flex-1 flex-col pt-5">
        <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <span>{blog.author}</span>
          {blog.publishedAt ? (
            <>
              <span aria-hidden>•</span>
              <time dateTime={blog.publishedAt}>
                {formatDate(blog.publishedAt, "d MMMM yyyy")}
              </time>
            </>
          ) : null}
          <span className="inline-flex items-center gap-1">
            <Heart aria-hidden className="size-3.5" />
            {blog.likes}
            <span className="sr-only"> likes</span>
          </span>
        </div>

        <h2 className="font-display mt-3 text-2xl leading-tight sm:text-3xl">
          <Link
            href={`/blog/${blog.slug}`}
            className="decoration-primary/30 hover:underline hover:underline-offset-4"
          >
            {blog.title}
          </Link>
        </h2>
        <p className="text-muted-foreground mt-3 line-clamp-3 leading-7">
          {blog.excerpt}
        </p>

        {blog.tags.length ? (
          <ul className="mt-4 flex flex-wrap gap-2" aria-label="Article tags">
            {blog.tags.map((tag) => (
              <li
                key={tag}
                className="bg-muted text-muted-foreground rounded-full px-3 py-1 text-xs"
              >
                {tag}
              </li>
            ))}
          </ul>
        ) : null}

        <Link
          href={`/blog/${blog.slug}`}
          className="text-foreground decoration-border mt-5 inline-flex min-h-11 w-fit items-center gap-2 text-sm font-semibold underline underline-offset-4"
        >
          Read more
          <ArrowUpRight
            aria-hidden
            className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
          />
        </Link>
      </div>
    </article>
  );
}

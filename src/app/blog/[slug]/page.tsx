import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, UserRound } from "lucide-react";
import { BlogComments, BlogLikeButton } from "@/components/blog";
import { absoluteSiteUrl } from "@/lib/site-url";
import { ApiError } from "@/services/api";
import { formatDate } from "@/utils";
import { getBlog } from "./blog-data";

type BlogPageProps = { params: Promise<{ slug: string }> };

const FALLBACK_IMAGE = "/images/utils/no-image.jpg";

export const revalidate = 300;

async function loadBlog(slug: string) {
  try {
    return await getBlog(slug);
  } catch (error) {
    if (
      error instanceof ApiError &&
      (error.status === 404 || error.code === "BLOG_NOT_FOUND")
    ) {
      notFound();
    }
    throw error;
  }
}

function absoluteImageUrl(url: string): string | undefined {
  if (!url) return undefined;
  try {
    return new URL(url, absoluteSiteUrl("/")).toString();
  } catch {
    return undefined;
  }
}

export async function generateMetadata({
  params,
}: BlogPageProps): Promise<Metadata> {
  const { slug } = await params;

  try {
    const blog = await loadBlog(slug);
    const title = blog.seo.metaTitle || blog.title;
    const description = blog.seo.metaDescription || blog.excerpt;
    const canonical = absoluteSiteUrl(`/blog/${blog.slug}`);
    const image = absoluteImageUrl(blog.coverImage.url);

    return {
      title,
      description,
      keywords: blog.seo.keywords.length ? blog.seo.keywords : blog.tags,
      alternates: { canonical },
      openGraph: {
        type: "article",
        url: canonical,
        title,
        description,
        images: image
          ? [{ url: image, alt: blog.coverImage.altText || blog.title }]
          : [],
        publishedTime: blog.publishedAt,
        authors: blog.author ? [blog.author] : undefined,
        tags: blog.tags,
      },
      twitter: {
        card: image ? "summary_large_image" : "summary",
        title,
        description,
        images: image ? [image] : undefined,
      },
    };
  } catch {
    return { title: "Blog" };
  }
}

export default async function BlogDetailPage({ params }: BlogPageProps) {
  const { slug } = await params;
  const blog = await loadBlog(slug);

  if (!blog.blogId) notFound();

  const canonical = absoluteSiteUrl(`/blog/${blog.slug}`);
  const image = absoluteImageUrl(blog.coverImage.url);
  const description = blog.seo.metaDescription || blog.excerpt;
  const blogPosting = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: blog.title,
    description,
    ...(image ? { image: [image] } : {}),
    ...(blog.author
      ? { author: { "@type": "Person", name: blog.author } }
      : {}),
    ...(blog.publishedAt ? { datePublished: blog.publishedAt } : {}),
    mainEntityOfPage: { "@type": "WebPage", "@id": canonical },
  };
  const safeJsonLd = JSON.stringify(blogPosting).replace(/</g, "\\u003c");
  const publicComments = blog.comments.map(({ name, comment }) => ({
    name,
    comment,
  }));

  return (
    <main className="container-wrapper pb-24 sm:pb-32">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd }}
      />

      <nav
        aria-label="Breadcrumb"
        className="text-muted-foreground pt-6 text-xs"
      >
        <ol className="flex min-w-0 flex-wrap items-center gap-2">
          <li>
            <Link
              href="/"
              className="hover:text-foreground inline-flex min-h-11 items-center"
            >
              Home
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li>
            <Link
              href="/blog"
              className="hover:text-foreground inline-flex min-h-11 items-center"
            >
              Blog
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li aria-current="page" className="text-foreground min-w-0 truncate">
            {blog.title}
          </li>
        </ol>
      </nav>

      <article>
        <header className="mx-auto max-w-5xl pt-10 text-center sm:pt-14">
          {blog.tags.length ? (
            <ul
              className="flex flex-wrap justify-center gap-2"
              aria-label="Article tags"
            >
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
          <h1 className="font-display mx-auto mt-5 max-w-4xl text-[clamp(2.75rem,7vw,6rem)] leading-[0.98] break-words">
            {blog.title}
          </h1>
          <p className="text-muted-foreground mx-auto mt-6 max-w-2xl text-lg leading-8 sm:text-xl sm:leading-9">
            {blog.excerpt}
          </p>
          <div className="text-muted-foreground mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-3 text-sm">
            <span className="inline-flex items-center gap-2">
              <UserRound aria-hidden className="size-4" />
              {blog.author}
            </span>
            {blog.publishedAt ? (
              <time
                dateTime={blog.publishedAt}
                className="inline-flex items-center gap-2"
              >
                <CalendarDays aria-hidden className="size-4" />
                {formatDate(blog.publishedAt, "d MMMM yyyy")}
              </time>
            ) : null}
            <BlogLikeButton slug={blog.slug} initialLikes={blog.likes} />
          </div>
        </header>

        <div className="bg-muted relative mx-auto mt-10 aspect-[16/9] max-w-6xl overflow-hidden rounded-2xl sm:mt-14">
          <Image
            src={blog.coverImage.url || FALLBACK_IMAGE}
            alt={blog.coverImage.altText || blog.title}
            fill
            priority
            sizes="(max-width: 1279px) 100vw, 1152px"
            className="object-cover"
          />
        </div>

        <div className="mx-auto max-w-3xl pt-10 sm:pt-16">
          <div
            className="text-foreground [&_a]:text-primary [&_blockquote]:border-primary [&_blockquote]:text-muted-foreground [&_h2]:font-display [&_h3]:font-display overflow-hidden text-base leading-8 break-words sm:text-lg sm:leading-9 [&_a]:font-medium [&_a]:underline [&_a]:underline-offset-4 [&_blockquote]:my-8 [&_blockquote]:border-l-4 [&_blockquote]:py-1 [&_blockquote]:pl-5 [&_h2]:mt-12 [&_h2]:mb-5 [&_h2]:text-3xl [&_h2]:leading-tight sm:[&_h2]:text-4xl [&_h3]:mt-9 [&_h3]:mb-4 [&_h3]:text-2xl [&_h3]:leading-tight sm:[&_h3]:text-3xl [&_img]:my-8 [&_img]:h-auto [&_img]:max-w-full [&_img]:rounded-xl [&_li]:my-2 [&_ol]:my-6 [&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:pl-6 [&_p]:my-5 [&_strong]:font-semibold [&_ul]:my-6 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6"
            dangerouslySetInnerHTML={{ __html: blog.content }}
          />

          <div className="border-border mt-12 border-t pt-8">
            <Link
              href="/blog"
              className="text-foreground decoration-border inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4"
            >
              ← Back to all articles
            </Link>
          </div>
        </div>
      </article>

      <div className="mx-auto max-w-6xl">
        <BlogComments slug={blog.slug} initialComments={publicComments} />
      </div>
    </main>
  );
}

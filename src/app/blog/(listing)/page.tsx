import type { Metadata } from "next";
import Link from "next/link";
import { BookOpenText } from "lucide-react";
import { BlogGrid } from "@/components/blog";
import { CatalogPagination } from "@/components/product";
import { getBlogs } from "@/services/blog";

type RawSearchParams = Record<string, string | string[] | undefined>;

const PAGE_SIZE = 12;

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Blog",
  description:
    "Discover gifting ideas, occasion guides, product stories, and useful tips from Harsh Hasthkala.",
  alternates: { canonical: "/blog" },
  openGraph: {
    title: "Harsh Hasthkala Blog",
    description:
      "Gifting inspiration, occasion guides, product stories, and useful tips.",
    url: "/blog",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "Harsh Hasthkala Blog",
    description:
      "Gifting inspiration, occasion guides, product stories, and useful tips.",
  },
};

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function pageFromSearchParams(raw: RawSearchParams): number {
  const parsed = Number(first(raw.page));
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 1;
}

export default async function BlogPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const raw = await searchParams;
  const page = pageFromSearchParams(raw);
  const response = await getBlogs({ page, limit: PAGE_SIZE });
  const { blogs, pagination } = response.data.data;

  return (
    <main className="container-wrapper pb-24 sm:pb-32">
      <nav
        aria-label="Breadcrumb"
        className="text-muted-foreground pt-6 text-xs"
      >
        <ol className="flex items-center gap-2">
          <li>
            <Link
              href="/"
              className="hover:text-foreground inline-flex min-h-11 items-center"
            >
              Home
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li aria-current="page" className="text-foreground">
            Blog
          </li>
        </ol>
      </nav>

      <header className="border-border grid gap-8 border-b pt-10 pb-14 sm:pt-14 sm:pb-18 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,.55fr)] lg:items-end lg:gap-16">
        <div>
          <p className="text-primary text-xs font-semibold tracking-[0.18em] uppercase">
            Stories with meaning
          </p>
          <h1 className="font-display mt-4 text-[clamp(3.5rem,8vw,7rem)] leading-[0.92]">
            Our Blog
          </h1>
        </div>
        <p className="text-muted-foreground max-w-xl text-base leading-7 sm:text-lg sm:leading-8">
          Gifting ideas, occasion guides, product stories, and useful tips to
          help every thoughtful gesture feel more personal.
        </p>
      </header>

      <section className="pt-14 sm:pt-20" aria-labelledby="latest-articles">
        <div className="mb-10 flex items-end justify-between gap-5 sm:mb-12">
          <div>
            <p className="text-muted-foreground text-xs font-medium tracking-[0.14em] uppercase">
              {pagination.total}{" "}
              {pagination.total === 1 ? "Article" : "Articles"}
            </p>
            <h2
              id="latest-articles"
              className="font-display mt-3 text-3xl sm:text-4xl"
            >
              Latest stories
            </h2>
          </div>
        </div>

        {blogs.length ? (
          <>
            <BlogGrid blogs={blogs} />
            <CatalogPagination
              basePath="/blog"
              searchParams={raw}
              pagination={pagination}
              itemLabel="articles"
            />
          </>
        ) : (
          <div className="border-border flex min-h-80 flex-col items-center justify-center rounded-2xl border px-6 text-center">
            <BookOpenText aria-hidden className="text-primary size-8" />
            <p className="font-display mt-5 text-3xl">
              No articles available right now.
            </p>
            <p className="text-muted-foreground mt-3 max-w-md leading-7">
              Check back soon for gifting inspiration and helpful ideas.
            </p>
          </div>
        )}
      </section>
    </main>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { CategoryGrid } from "@/components/category";
import { categoryService } from "@/services/category";

export const metadata: Metadata = {
  title: "Shop by Category",
  description:
    "Explore handcrafted gifts and thoughtful keepsakes by category at Harsh Hasthkala.",
  alternates: { canonical: "/categories" },
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    url: "/categories",
    title: "Shop by Category | Harsh Hasthkala",
    description:
      "Explore handcrafted gifts and thoughtful keepsakes by category at Harsh Hasthkala.",
  },
};

export default async function CategoriesPage() {
  await connection();
  const response = await categoryService.getCategoryTree();
  const categories = response.data;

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
            Categories
          </li>
        </ol>
      </nav>

      <header className="border-border grid gap-8 border-b pt-12 pb-14 sm:pt-16 sm:pb-20 lg:grid-cols-[minmax(0,1.2fr)_minmax(18rem,.8fr)] lg:items-end">
        <div>
          <p className="text-primary text-xs font-semibold tracking-[0.18em] uppercase">
            Find your perfect piece
          </p>
          <h1 className="font-display mt-4 text-[clamp(3.25rem,8vw,7rem)] leading-[0.95]">
            Shop by
            <br />
            Category
          </h1>
        </div>
        <p className="text-muted-foreground max-w-xl text-base leading-7 sm:text-lg sm:leading-8 lg:pb-2">
          From small gestures to lasting keepsakes, explore collections made
          with care for every person, moment, and story.
        </p>
      </header>

      {categories.length ? (
        <section className="pt-14 sm:pt-20" aria-labelledby="collections-title">
          <div className="mb-9 flex items-end justify-between gap-6 sm:mb-12">
            <div>
              <p className="text-muted-foreground text-xs font-medium tracking-[0.14em] uppercase">
                {categories.length} collections
              </p>
              <h2
                id="collections-title"
                className="font-display mt-3 text-3xl sm:text-4xl"
              >
                Explore all
              </h2>
            </div>
            <div
              aria-hidden
              className="border-border hidden flex-1 border-t sm:block"
            />
          </div>

          <CategoryGrid
            categories={categories}
            priorityCount={3}
            className="grid grid-cols-1 gap-x-5 gap-y-14 min-[30rem]:grid-cols-2 sm:gap-y-16 lg:grid-cols-3 lg:gap-x-7 xl:gap-x-9"
          />
        </section>
      ) : (
        <section className="flex min-h-[24rem] items-center justify-center py-16 text-center">
          <div>
            <p className="font-display text-3xl sm:text-4xl">
              Collections are taking shape
            </p>
            <p className="text-muted-foreground mx-auto mt-3 max-w-md leading-7">
              There are no active categories to explore right now. Please check
              back soon.
            </p>
            <Link
              href="/"
              className="button-base bg-foreground text-background mt-7 rounded-full"
            >
              Return home
            </Link>
          </div>
        </section>
      )}
    </main>
  );
}

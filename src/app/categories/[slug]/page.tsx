import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ArrowUpRight } from "lucide-react";
import {
  CatalogPagination,
  ProductFilters,
  ProductGrid,
  SortSelect,
  type CatalogSearchParams,
} from "@/components/product";
import { parseCatalogQuery } from "@/lib/catalog-query";
import { ApiError } from "@/services/api/errors";
import { categoryService } from "@/services/category";

type CategoryPageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<CatalogSearchParams>;
};

const getCategory = cache(async (slug: string) => {
  const response = await categoryService.getCategoryBySlug(slug);
  return response.data;
});

async function loadCategory(slug: string) {
  try {
    return await getCategory(slug);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
}

export async function generateMetadata({
  params,
}: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  try {
    const category = await loadCategory(slug);
    const title = category.seo.title || category.name;
    const description = category.seo.description || category.description;
    return {
      title,
      description,
      keywords: category.seo.keywords,
      openGraph: {
        title,
        description,
        images: category.image?.url ? [category.image.url] : [],
      },
    };
  } catch {
    return { title: "Category | Harsh Hasthkala" };
  }
}

export default async function CategoryPage({
  params,
  searchParams,
}: CategoryPageProps) {
  const [{ slug }, raw] = await Promise.all([params, searchParams]);
  const category = await loadCategory(slug);
  const {
    params: productParams,
    filters,
    sort,
  } = parseCatalogQuery(raw, false);
  const [childrenResponse, productsResponse] = await Promise.all([
    categoryService.getCategoryChildren(slug),
    categoryService.getCategoryProducts(slug, productParams),
  ]);
  const children = childrenResponse.data;
  const products = productsResponse.data.data.products;
  const pagination = productsResponse.data.data.pagination;
  const total = category.productCount;
  const basePath = `/categories/${category.slug}`;

  return (
    <main className="container-wrapper pb-24 sm:pb-32">
      <nav
        aria-label="Breadcrumb"
        className="text-muted-foreground pt-6 text-xs"
      >
        <ol className="flex flex-wrap items-center gap-2">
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
              href="/categories"
              className="hover:text-foreground inline-flex min-h-11 items-center"
            >
              Categories
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li aria-current="page" className="text-foreground">
            {category.name}
          </li>
        </ol>
      </nav>

      <header className="border-border grid gap-8 border-b pt-8 pb-12 sm:pt-12 sm:pb-16 lg:grid-cols-[minmax(0,.85fr)_minmax(0,1.15fr)] lg:items-center lg:gap-14">
        <div className="bg-muted relative aspect-[16/10] overflow-hidden rounded-2xl lg:order-2">
          {category.image?.url ? (
            <Image
              src={category.image.url}
              alt={category.name}
              fill
              priority
              sizes="(max-width: 1023px) 100vw, 55vw"
              className="object-cover"
            />
          ) : (
            <div className="from-muted to-surface absolute inset-0 flex items-end bg-gradient-to-br p-8">
              <span
                aria-hidden
                className="font-display text-primary/10 absolute top-1/2 right-8 -translate-y-1/2 text-[clamp(7rem,18vw,14rem)] leading-none"
              >
                {category.name.charAt(0)}
              </span>
              <div className="border-primary/25 w-20 border-t" />
            </div>
          )}
        </div>
        <div>
          <p className="text-primary text-xs font-semibold tracking-[0.18em] uppercase">
            The collection
          </p>
          <h1 className="font-display mt-4 text-[clamp(3rem,7vw,6rem)] leading-[0.98]">
            {category.name}
          </h1>
          {category.description ? (
            <p className="text-muted-foreground mt-6 max-w-xl text-base leading-7 sm:text-lg sm:leading-8">
              {category.description}
            </p>
          ) : null}
          <a
            href="#products"
            className="text-foreground decoration-border mt-7 inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline underline-offset-4"
          >
            Shop the collection <ArrowUpRight aria-hidden className="size-4" />
          </a>
        </div>
      </header>

      {children.length ? (
        <section
          className="border-border border-b py-10 sm:py-12"
          aria-labelledby="child-categories-title"
        >
          <h2
            id="child-categories-title"
            className="font-display text-2xl sm:text-3xl"
          >
            Explore within
          </h2>
          <div className="-mx-4 mt-6 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:px-0 lg:grid-cols-4">
            {children.map((child) => (
              <Link
                key={child.id}
                href={`/categories/${child.slug}`}
                className="border-border hover:border-primary/35 hover:bg-muted flex min-h-20 min-w-[72vw] snap-start items-center justify-between rounded-xl border px-5 transition-colors sm:min-w-0"
              >
                <span className="font-medium">{child.name}</span>
                <ArrowUpRight aria-hidden className="size-4" />
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section
        id="products"
        className="scroll-mt-28 pt-14 sm:pt-20"
        aria-labelledby="products-title"
      >
        <div className="mb-10 flex items-end justify-between gap-5">
          <div>
            {Number.isFinite(total) ? (
              <p className="text-muted-foreground text-xs font-medium tracking-[0.14em] uppercase">
                {total} {total === 1 ? "Product" : "Products"}
              </p>
            ) : null}
            <h2
              id="products-title"
              className="font-display mt-3 text-3xl sm:text-4xl"
            >
              Shop {category.name}
            </h2>
          </div>
          <div className="hidden lg:block">
            <SortSelect value={sort} />
          </div>
        </div>
        <div className="mb-8 flex gap-3 lg:hidden">
          <ProductFilters
            key={JSON.stringify(filters)}
            initialValues={filters}
            showCategory={false}
          />
          <SortSelect value={sort} />
        </div>
        <div className="grid gap-10 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-10 xl:gap-14">
          <div className="hidden lg:block">
            <ProductFilters
              key={JSON.stringify(filters)}
              initialValues={filters}
              showCategory={false}
            />
          </div>
          <div>
            <ProductGrid products={products} clearHref={basePath} />
            <CatalogPagination
              basePath={basePath}
              searchParams={raw}
              pagination={pagination}
            />
          </div>
        </div>
      </section>
    </main>
  );
}

import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import {
  CatalogPagination,
  ProductFilters,
  ProductGrid,
  SortSelect,
  type CatalogSearchParams,
} from "@/components/product";
import { parseCatalogQuery } from "@/lib/catalog-query";
import { productService } from "@/services/product";
import { JsonLd } from "@/components/seo";
import {
  absolutePublicUrl,
  buildBreadcrumbJsonLd,
  catalogCanonicalUrl,
  catalogIndexing,
} from "@/lib/seo";

const occasions = {
  her: {
    title: "Gifts For Her",
    description: "A curated collection of handmade gifts for her.",
    search: "GIFTS_FOR_HER",
    href: "/occasions/gifts-for-her",
    image: "/images/gifts-for-loved-ones/gifts-for-her.webp",
  },
  him: {
    title: "Gifts For Him",
    description: "A curated collection of handmade gifts for him.",
    search: "GIFTS_FOR_HIM",
    href: "/occasions/gifts-for-him",
    image: "/images/gifts-for-loved-ones/gifts-for-him.webp",
  },
} as const;

export type Occasion = keyof typeof occasions;

export type OccasionCatalogPageProps = {
  occasion: Occasion;
  searchParams: Promise<CatalogSearchParams>;
};

export function getOccasionMetadata(
  occasion: Occasion,
  searchParams: CatalogSearchParams = {},
): Metadata {
  const collection = occasions[occasion];
  const title = `${collection.title} | Harsh Hasthkala`;
  const image = absolutePublicUrl(collection.image);
  const indexing = catalogIndexing(collection.href, searchParams);
  const { canonical } = catalogCanonicalUrl(collection.href, searchParams);

  return {
    title: { absolute: title },
    description: collection.description,
    ...indexing,
    openGraph: {
      type: "website",
      title,
      description: collection.description,
      url: canonical,
      images: image ? [{ url: image, alt: collection.title }] : [],
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title,
      description: collection.description,
      images: image ? [image] : undefined,
    },
  };
}

export async function OccasionCatalogPage({
  occasion,
  searchParams,
}: OccasionCatalogPageProps) {
  const collection = occasions[occasion];
  const raw = await searchParams;
  const {
    params: productParams,
    filters,
    sort,
  } = parseCatalogQuery(raw, false);
  const response = await productService.getProducts({
    ...productParams,
    search: collection.search,
  });
  const { products, pagination } = response.data.data;
  const total = pagination.total;
  const breadcrumbData = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Occasions", path: "/occasions" },
    { name: collection.title, path: collection.href },
  ]);

  return (
    <main className="container-wrapper pb-24 sm:pb-32">
      <JsonLd data={breadcrumbData} />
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
              href="/occasions"
              className="hover:text-foreground inline-flex min-h-11 items-center"
            >
              Occasions
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li aria-current="page" className="text-foreground">
            {collection.title}
          </li>
        </ol>
      </nav>

      <header className="border-border grid gap-8 border-b pt-8 pb-12 sm:pt-12 sm:pb-16 lg:grid-cols-[minmax(0,.85fr)_minmax(0,1.15fr)] lg:items-center lg:gap-14">
        <div className="bg-muted relative aspect-[16/10] overflow-hidden rounded-2xl lg:order-2">
          <Image
            src={collection.image}
            alt={collection.title}
            fill
            priority
            sizes="(max-width: 1023px) 100vw, 55vw"
            className="object-cover"
          />
        </div>
        <div>
          <p className="text-primary text-xs font-semibold tracking-[0.18em] uppercase">
            The collection
          </p>
          <h1 className="font-display mt-4 text-[clamp(3rem,7vw,6rem)] leading-[0.98]">
            {collection.title}
          </h1>
          <p className="text-muted-foreground mt-6 max-w-xl text-base leading-7 sm:text-lg sm:leading-8">
            {collection.description}
          </p>
          <a
            href="#products"
            className="text-foreground decoration-border mt-7 inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline underline-offset-4"
          >
            Shop the collection
            <ArrowUpRight aria-hidden className="size-4" />
          </a>
        </div>
      </header>

      <section
        id="products"
        className="scroll-mt-28 pt-14 sm:pt-20"
        aria-labelledby="products-title"
      >
        <div className="mb-10 flex items-end justify-between gap-5">
          <div>
            <p className="text-muted-foreground text-xs font-medium tracking-[0.14em] uppercase">
              {total} {total === 1 ? "Product" : "Products"}
            </p>
            <h2
              id="products-title"
              className="font-display mt-3 text-3xl sm:text-4xl"
            >
              Shop {collection.title}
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
            {products.length ? (
              <>
                <ProductGrid
                  products={products}
                  itemListId={`occasion_${occasion}`}
                  itemListName={collection.title}
                />
                <CatalogPagination
                  basePath={collection.href}
                  searchParams={raw}
                  pagination={pagination}
                />
              </>
            ) : (
              <div className="border-border flex min-h-80 flex-col items-center justify-center rounded-2xl border px-6 text-center">
                <p className="font-display text-3xl">No products found</p>
                <p className="text-muted-foreground mt-3 max-w-sm">
                  Try adjusting your filters or browse all of our handmade
                  gifts.
                </p>
                <Link
                  href="/products"
                  className="button-base bg-foreground text-background mt-7 rounded-full"
                >
                  Browse all products
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}

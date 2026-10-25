import type { Metadata } from "next";
import { SearchIcon } from "lucide-react";
import { ProductGrid } from "@/components/product/ProductListing/ProductGrid";
import { CatalogPagination } from "@/components/product/ProductListing/CatalogPagination";
import { productService } from "@/services/product";
import { SearchTracker } from "@/components/analytics/EcommerceTrackers";

export const metadata: Metadata = {
  title: "Search",
  description: "Search handcrafted gifts from Harsh Hasthkala.",
  alternates: { canonical: "/search" },
  robots: { index: false, follow: true },
};

type RawSearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const raw = await searchParams;
  const q = first(raw.q).trim().slice(0, 100);
  const parsedPage = Number(first(raw.page));
  const page = Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const response = q
    ? await productService.getProducts({ search: q, page, limit: 24 })
    : null;
  const products = response?.data.data.products ?? [];
  const pagination = response?.data.data.pagination;

  return (
    <main className="container-wrapper pt-10 pb-24 sm:pt-14">
      <SearchTracker searchTerm={q} />
      <header className="pb-10 sm:pb-12">
        <p className="text-primary text-xs font-semibold tracking-[0.18em] uppercase">
          Find something meaningful
        </p>
        <h1 className="font-display mt-4 text-4xl leading-tight sm:text-5xl">
          {q ? <>Search results for “{q}”</> : "Search products"}
        </h1>
        {pagination ? (
          <p className="text-muted-foreground mt-4 text-sm">
            {pagination.total} {pagination.total === 1 ? "product" : "products"}{" "}
            found
          </p>
        ) : null}
      </header>

      {q && products.length ? (
        <section aria-label="Search results">
          <ProductGrid
            products={products}
            clearHref={`/search?q=${encodeURIComponent(q)}`}
            itemListId="search_results"
            itemListName={`Search results: ${q}`}
          />
          {pagination ? (
            <CatalogPagination
              basePath="/search"
              searchParams={raw}
              pagination={pagination}
            />
          ) : null}
        </section>
      ) : (
        <div className="border-border flex min-h-80 flex-col items-center justify-center rounded-2xl border px-6 text-center">
          <span className="bg-muted center size-14 rounded-full">
            <SearchIcon aria-hidden className="text-primary size-6" />
          </span>
          <p className="font-display mt-5 text-3xl">No products found</p>
          <p className="text-muted-foreground mt-3">Try another keyword.</p>
        </div>
      )}
    </main>
  );
}

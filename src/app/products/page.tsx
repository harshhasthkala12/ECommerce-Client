import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { ProductCard } from "@/components/home/ProductShelf/ProductCard";
import { ProductFilters, SortSelect, type CatalogFilterValues } from "@/components/product";
import { categoryService } from "@/services/category";
import { productService, type ProductListParams, type ProductSort } from "@/services/product";

export const metadata: Metadata = {
  title: "All Products | Harsh Hasthkala",
  description: "Explore thoughtful, handcrafted gifts made for every story and celebration.",
};

type RawSearchParams = Record<string, string | string[] | undefined>;
const PAGE_SIZE = 24;
const productSorts = new Set<ProductSort>(["newest", "price_asc", "price_desc", "rating"]);

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function positiveNumber(value: string, fallback?: number): number | undefined {
  if (!value) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

function parseQuery(raw: RawSearchParams): { params: ProductListParams; filters: CatalogFilterValues; sort: ProductSort } {
  const search = first(raw.search).trim().slice(0, 100);
  const category = first(raw.category);
  const ratingValue = positiveNumber(first(raw.rating));
  const rating = ratingValue !== undefined && ratingValue >= 1 && ratingValue <= 5 ? ratingValue : undefined;
  const minPrice = positiveNumber(first(raw.minPrice));
  const maxPrice = positiveNumber(first(raw.maxPrice));
  const page = Math.max(1, Math.floor(positiveNumber(first(raw.page), 1) ?? 1));
  const rawSort = first(raw.sort) as ProductSort;
  const sort = productSorts.has(rawSort) ? rawSort : "newest";
  const available = first(raw.available) === "true";
  return {
    params: { page, limit: PAGE_SIZE, search: search || undefined, category: category || undefined, rating, available: available || undefined, minPrice, maxPrice, sort },
    filters: { search, category, rating: rating ? String(rating) : "", available, minPrice: minPrice === undefined ? "" : String(minPrice), maxPrice: maxPrice === undefined ? "" : String(maxPrice) },
    sort,
  };
}

function pageHref(raw: RawSearchParams, page: number): string {
  const params = new URLSearchParams();
  Object.entries(raw).forEach(([key, value]) => {
    const item = first(value);
    if (item && key !== "page") params.set(key, item);
  });
  if (page > 1) params.set("page", String(page));
  return params.size ? `/products?${params}` : "/products";
}

function Pagination({ raw, page, totalPages, hasPreviousPage, hasNextPage }: { raw: RawSearchParams; page: number; totalPages: number; hasPreviousPage: boolean; hasNextPage: boolean }) {
  if (totalPages <= 1) return null;
  const pages = Array.from({ length: totalPages }, (_, index) => index + 1).filter((item) => item === 1 || item === totalPages || Math.abs(item - page) <= 1);
  return (
    <nav className="mt-14 flex items-center justify-center gap-2" aria-label="Product pages">
      <Link href={pageHref(raw, page - 1)} scroll={false} aria-disabled={!hasPreviousPage} className="center border-border touch-target rounded-full border aria-disabled:pointer-events-none aria-disabled:opacity-35"><ChevronLeft aria-hidden className="size-4" /><span className="sr-only">Previous page</span></Link>
      {pages.map((item, index) => <span key={item} className="contents">{index > 0 && pages[index - 1] !== item - 1 ? <span aria-hidden className="px-1">…</span> : null}<Link href={pageHref(raw, item)} scroll={false} aria-current={item === page ? "page" : undefined} className="center border-border aria-current:bg-foreground aria-current:text-background touch-target rounded-full border text-sm">{item}</Link></span>)}
      <Link href={pageHref(raw, page + 1)} scroll={false} aria-disabled={!hasNextPage} className="center border-border touch-target rounded-full border aria-disabled:pointer-events-none aria-disabled:opacity-35"><ChevronRight aria-hidden className="size-4" /><span className="sr-only">Next page</span></Link>
    </nav>
  );
}

export default async function ProductsPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const raw = await searchParams;
  const { params, filters, sort } = parseQuery(raw);
  const [response, categoriesResponse] = await Promise.all([
    productService.getProducts(params),
    categoryService.getCategories().catch(() => ({ data: [] })),
  ]);
  const products = response.data;
  const meta = response.meta;
  const total = meta?.totalItems ?? products.length;

  return (
    <main className="container-wrapper pb-24">
      <nav aria-label="Breadcrumb" className="text-muted-foreground pt-6 text-xs"><ol className="flex items-center gap-2"><li><Link href="/" className="hover:text-foreground min-h-11 py-3">Home</Link></li><li aria-hidden>/</li><li aria-current="page" className="text-foreground">Products</li></ol></nav>
      <header className="max-w-3xl pt-10 pb-12 sm:pt-14 sm:pb-16">
        <p className="text-primary text-xs font-semibold tracking-[0.18em] uppercase">Made to mean more</p>
        <h1 className="font-display mt-4 text-5xl leading-none sm:text-6xl lg:text-7xl">All Products</h1>
        <p className="text-muted-foreground mt-5 max-w-2xl text-base leading-7 sm:text-lg">Discover thoughtful pieces, handcrafted details, and personal gifts designed to hold a little more meaning.</p>
      </header>

      <div className="border-border flex items-center justify-between border-y py-4 lg:ml-[18.5rem]">
        <p className="text-muted-foreground text-sm" aria-live="polite"><span className="text-foreground font-semibold">{total}</span> {total === 1 ? "product" : "products"}</p>
        <div className="hidden lg:block"><SortSelect value={sort} /></div>
      </div>
      <div className="mt-4 flex gap-3 lg:hidden"><ProductFilters key={JSON.stringify(filters)} categories={categoriesResponse.data} initialValues={filters} /><SortSelect value={sort} /></div>

      <div className="mt-10 grid gap-10 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-10 xl:gap-14">
        <div className="hidden lg:block"><ProductFilters key={JSON.stringify(filters)} categories={categoriesResponse.data} initialValues={filters} /></div>
        <section aria-label="Products">
          {products.length ? (
            <><div className="grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-5 lg:grid-cols-3 xl:grid-cols-4 xl:gap-x-6">{products.map((product, index) => <ProductCard key={product.id} product={product} priority={index < 4} />)}</div>{meta ? <Pagination raw={raw} {...meta} /> : null}</>
          ) : (
            <div className="border-border flex min-h-80 flex-col items-center justify-center rounded-2xl border px-6 text-center"><p className="font-display text-3xl">No products found</p><p className="text-muted-foreground mt-3 max-w-sm">Try adjusting your filters or search to discover something else.</p><Link href="/products" className="button-base bg-foreground text-background mt-7 rounded-full">Clear filters</Link></div>
          )}
        </section>
      </div>
    </main>
  );
}

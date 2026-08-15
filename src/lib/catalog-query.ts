import type { CatalogFilterValues } from "@/components/product";
import type { ProductListParams, ProductSort } from "@/services/product";
import type { CatalogSearchParams } from "@/components/product";

export const CATALOG_PAGE_SIZE = 24;
const productSorts = new Set<ProductSort>([
  "newest",
  "price_asc",
  "price_desc",
  "rating",
]);

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function nonNegativeNumber(
  value: string,
  fallback?: number,
): number | undefined {
  if (!value) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

export function parseCatalogQuery(
  raw: CatalogSearchParams,
  includeCategory = true,
): {
  params: ProductListParams;
  filters: CatalogFilterValues;
  sort: ProductSort;
} {
  const search = first(raw.search).trim().slice(0, 100);
  const category = includeCategory ? first(raw.category) : "";
  const ratingValue = nonNegativeNumber(first(raw.rating));
  const rating =
    ratingValue !== undefined && ratingValue >= 1 && ratingValue <= 5
      ? ratingValue
      : undefined;
  const minPrice = nonNegativeNumber(first(raw.minPrice));
  const maxPrice = nonNegativeNumber(first(raw.maxPrice));
  const page = Math.max(
    1,
    Math.floor(nonNegativeNumber(first(raw.page), 1) ?? 1),
  );
  const rawSort = first(raw.sort) as ProductSort;
  const sort = productSorts.has(rawSort) ? rawSort : "newest";
  const available = first(raw.available) === "true";

  return {
    params: {
      page,
      limit: CATALOG_PAGE_SIZE,
      search: search || undefined,
      category: category || undefined,
      rating,
      available: available || undefined,
      minPrice,
      maxPrice,
      sort,
    },
    filters: {
      search,
      category,
      rating: rating ? String(rating) : "",
      available,
      minPrice: minPrice === undefined ? "" : String(minPrice),
      maxPrice: maxPrice === undefined ? "" : String(maxPrice),
    },
    sort,
  };
}

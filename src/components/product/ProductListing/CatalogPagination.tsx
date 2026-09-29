import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Pagination } from "@/types";

export type CatalogSearchParams = Record<string, string | string[] | undefined>;
interface CatalogPaginationProps {
  pagination: Pagination;
  basePath: string;
  searchParams: CatalogSearchParams;
  itemLabel?: string;
}

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}
function pageHref(
  basePath: string,
  raw: CatalogSearchParams,
  page: number,
): string {
  const params = new URLSearchParams();
  Object.entries(raw).forEach(([key, value]) => {
    const item = first(value);
    if (item && key !== "page") params.set(key, item);
  });
  if (page > 1) params.set("page", String(page));
  return params.size ? `${basePath}?${params}` : basePath;
}

export function CatalogPagination({
  pagination,
  basePath,
  searchParams,
  itemLabel = "products",
}: CatalogPaginationProps) {
  if (pagination.totalPages <= 1) return null;
  const pages = Array.from(
    { length: pagination.totalPages },
    (_, index) => index + 1,
  ).filter(
    (page) =>
      page === 1 ||
      page === pagination.totalPages ||
      Math.abs(page - pagination.page) <= 1,
  );
  return (
    <nav
      className="mt-14 flex items-center justify-center gap-2"
      aria-label={`${itemLabel} pages, ${pagination.total} ${itemLabel}, ${pagination.limit} per page`}
    >
      <Link
        href={pageHref(basePath, searchParams, pagination.page - 1)}
        scroll={false}
        aria-disabled={pagination.page <= 1}
        className="center border-border touch-target rounded-full border aria-disabled:pointer-events-none aria-disabled:opacity-35"
      >
        <ChevronLeft aria-hidden className="size-4" />
        <span className="sr-only">Previous page</span>
      </Link>
      {pages.map((page, index) => (
        <span key={page} className="contents">
          {index > 0 && pages[index - 1] !== page - 1 ? (
            <span aria-hidden className="px-1">
              …
            </span>
          ) : null}
          <Link
            href={pageHref(basePath, searchParams, page)}
            scroll={false}
            aria-current={page === pagination.page ? "page" : undefined}
            className="center border-border aria-current:bg-foreground aria-current:text-background touch-target rounded-full border text-sm"
          >
            {page}
          </Link>
        </span>
      ))}
      <Link
        href={pageHref(basePath, searchParams, pagination.page + 1)}
        scroll={false}
        aria-disabled={pagination.page >= pagination.totalPages}
        className="center border-border touch-target rounded-full border aria-disabled:pointer-events-none aria-disabled:opacity-35"
      >
        <ChevronRight aria-hidden className="size-4" />
        <span className="sr-only">Next page</span>
      </Link>
    </nav>
  );
}

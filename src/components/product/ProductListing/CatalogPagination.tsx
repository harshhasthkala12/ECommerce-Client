import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { PaginationMeta } from "@/types";

export type CatalogSearchParams = Record<
  string,
  string | string[] | undefined
>;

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
  basePath,
  searchParams,
  meta,
}: {
  basePath: string;
  searchParams: CatalogSearchParams;
  meta: PaginationMeta;
}) {
  if (meta.totalPages <= 1) return null;
  const pages = Array.from({ length: meta.totalPages }, (_, index) => index + 1)
    .filter(
      (item) =>
        item === 1 ||
        item === meta.totalPages ||
        Math.abs(item - meta.page) <= 1,
    );

  return (
    <nav className="mt-14 flex items-center justify-center gap-2" aria-label="Product pages">
      <Link href={pageHref(basePath, searchParams, meta.page - 1)} scroll={false} aria-disabled={!meta.hasPreviousPage} className="center border-border touch-target rounded-full border aria-disabled:pointer-events-none aria-disabled:opacity-35"><ChevronLeft aria-hidden className="size-4" /><span className="sr-only">Previous page</span></Link>
      {pages.map((item, index) => (
        <span key={item} className="contents">
          {index > 0 && pages[index - 1] !== item - 1 ? <span aria-hidden className="px-1">…</span> : null}
          <Link href={pageHref(basePath, searchParams, item)} scroll={false} aria-current={item === meta.page ? "page" : undefined} className="center border-border aria-current:bg-foreground aria-current:text-background touch-target rounded-full border text-sm">{item}</Link>
        </span>
      ))}
      <Link href={pageHref(basePath, searchParams, meta.page + 1)} scroll={false} aria-disabled={!meta.hasNextPage} className="center border-border touch-target rounded-full border aria-disabled:pointer-events-none aria-disabled:opacity-35"><ChevronRight aria-hidden className="size-4" /><span className="sr-only">Next page</span></Link>
    </nav>
  );
}

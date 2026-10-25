import { absoluteSiteUrl } from "@/lib/site-url";

export const SITEMAP_PAGE_SIZE = 100;

export interface SitemapUrl {
  loc: string;
  lastmod?: string;
  changefreq?: "daily" | "weekly" | "monthly" | "yearly";
  priority?: number;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function validLastModified(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? undefined : date.toISOString();
}

export function sitemapIndexXml(paths: readonly string[]): string {
  const unique = [...new Set(paths)];
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...unique.map(
      (path) =>
        `  <sitemap><loc>${escapeXml(absoluteSiteUrl(path))}</loc></sitemap>`,
    ),
    "</sitemapindex>",
  ].join("\n");
}

export function sitemapUrlSetXml(entries: readonly SitemapUrl[]): string {
  const unique = new Map<string, SitemapUrl>();
  for (const entry of entries) {
    try {
      const url = new URL(entry.loc);
      if (url.protocol !== "http:" && url.protocol !== "https:") continue;
      url.hash = "";
      unique.set(url.toString(), { ...entry, loc: url.toString() });
    } catch {
      // Ignore malformed records instead of emitting malformed XML.
    }
  }

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...[...unique.values()].map((entry) => {
      const fields = [`<loc>${escapeXml(entry.loc)}</loc>`];
      if (entry.lastmod)
        fields.push(`<lastmod>${escapeXml(entry.lastmod)}</lastmod>`);
      if (entry.changefreq)
        fields.push(`<changefreq>${entry.changefreq}</changefreq>`);
      if (entry.priority !== undefined)
        fields.push(`<priority>${entry.priority}</priority>`);
      return `  <url>${fields.join("")}</url>`;
    }),
    "</urlset>",
  ].join("\n");
}

export function staticSitemapEntries(): SitemapUrl[] {
  const paths = [
    "/",
    "/products",
    "/categories",
    "/occasions",
    "/occasions/gifts-for-her",
    "/occasions/gifts-for-him",
    "/blog",
    "/about",
    "/careers",
    "/contact",
    "/policies/faq",
    "/policies/payment",
    "/policies/privacy",
    "/policies/refund",
    "/policies/shipping",
    "/policies/terms",
  ];

  return paths.map((path) => ({
    loc: absoluteSiteUrl(path),
    changefreq: path === "/" ? "weekly" : "monthly",
    priority: path === "/" ? 1 : path === "/products" ? 0.9 : 0.7,
  }));
}

export function sitemapPageCount(total: unknown): number {
  return Math.max(
    1,
    Math.ceil(
      typeof total === "number" && Number.isFinite(total) && total > 0
        ? total / SITEMAP_PAGE_SIZE
        : 1,
    ),
  );
}

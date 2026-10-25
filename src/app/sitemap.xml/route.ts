import {
  SITEMAP_PAGE_SIZE,
  sitemapIndexXml,
  sitemapPageCount,
} from "@/lib/sitemap";
import { getBlogs } from "@/services/blog";
import { productService } from "@/services/product";

export const revalidate = 3600;

const headers = {
  "Content-Type": "application/xml; charset=utf-8",
  "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
};

async function productPages() {
  try {
    const response = await productService.getProducts({
      page: 1,
      limit: SITEMAP_PAGE_SIZE,
    });
    return sitemapPageCount(response.data.data.pagination.total);
  } catch {
    return 1;
  }
}

async function blogPages() {
  try {
    const response = await getBlogs({ page: 1, limit: SITEMAP_PAGE_SIZE });
    return sitemapPageCount(response.data.data.pagination.total);
  } catch {
    return 1;
  }
}

export async function GET() {
  const [products, blogs] = await Promise.all([productPages(), blogPages()]);
  const paths = [
    "/sitemaps/static.xml",
    "/sitemaps/categories.xml",
    ...Array.from(
      { length: products },
      (_, index) => `/sitemaps/products-${index + 1}.xml`,
    ),
    ...Array.from(
      { length: blogs },
      (_, index) => `/sitemaps/blogs-${index + 1}.xml`,
    ),
  ];

  return new Response(sitemapIndexXml(paths), { status: 200, headers });
}

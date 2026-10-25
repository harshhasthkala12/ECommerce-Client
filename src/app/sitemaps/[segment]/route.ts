import { categoryHref } from "@/lib/category";
import { absoluteSiteUrl } from "@/lib/site-url";
import {
  SITEMAP_PAGE_SIZE,
  sitemapUrlSetXml,
  staticSitemapEntries,
  validLastModified,
  type SitemapUrl,
} from "@/lib/sitemap";
import { getBlogs } from "@/services/blog";
import { categoryService } from "@/services/category";
import { productService } from "@/services/product";

export const revalidate = 3600;

const successHeaders = {
  "Content-Type": "application/xml; charset=utf-8",
  "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
};

async function categoryEntries(): Promise<SitemapUrl[]> {
  // The public list endpoint returns active categories across levels and does
  // not depend on the navigation-tree aggregation pipeline.
  const response = await categoryService.getCategories();
  return response.data
    .filter((category) =>
      Boolean(category.id && category.name && category.slug),
    )
    .map((category) => ({
      loc: absoluteSiteUrl(categoryHref(category.slug, category.level)),
      lastmod: validLastModified(category.updatedAt),
      changefreq: "weekly" as const,
      priority: 0.8,
    }));
}

async function productEntries(page: number): Promise<SitemapUrl[]> {
  const response = await productService.getProducts({
    page,
    limit: SITEMAP_PAGE_SIZE,
  });
  return response.data.data.products
    .filter((product) =>
      Boolean(
        (product.productId || product._id) && product.name && product.slug,
      ),
    )
    .map((product) => ({
      loc: absoluteSiteUrl(`/products/${encodeURIComponent(product.slug)}`),
      lastmod: validLastModified(product.updatedAt),
      changefreq: "weekly" as const,
      priority: 0.8,
    }));
}

async function blogEntries(page: number): Promise<SitemapUrl[]> {
  const response = await getBlogs({ page, limit: SITEMAP_PAGE_SIZE });
  return response.data.data.blogs
    .filter((blog) => Boolean(blog.blogId && blog.title && blog.slug))
    .map((blog) => ({
      loc: absoluteSiteUrl(`/blog/${encodeURIComponent(blog.slug)}`),
      lastmod: validLastModified(blog.publishedAt),
      changefreq: "monthly" as const,
      priority: 0.7,
    }));
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ segment: string }> },
) {
  const { segment } = await params;
  let load: (() => Promise<SitemapUrl[]>) | undefined;

  if (segment === "static.xml") {
    load = async () => staticSitemapEntries();
  } else if (segment === "categories.xml") {
    load = categoryEntries;
  } else {
    const match = /^(products|blogs)-(\d+)\.xml$/.exec(segment);
    const page = Number(match?.[2]);
    if (match && Number.isSafeInteger(page) && page > 0) {
      load =
        match[1] === "products"
          ? () => productEntries(page)
          : () => blogEntries(page);
    }
  }

  if (!load) return new Response("Sitemap not found", { status: 404 });

  try {
    return new Response(sitemapUrlSetXml(await load()), {
      status: 200,
      headers: successHeaders,
    });
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.error(`Sitemap segment ${segment} could not be loaded`, error);
    }
    return new Response(sitemapUrlSetXml([]), {
      status: 503,
      headers: { ...successHeaders, "Retry-After": "300" },
    });
  }
}

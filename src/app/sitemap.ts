import type { MetadataRoute } from "next";
import { absoluteSiteUrl } from "@/lib/site-url";
import { getBlogs } from "@/services/blog";

const BLOG_PAGE_SIZE = 100;

const staticPaths = [
  "",
  "/products",
  "/categories",
  "/blog",
  "/about",
  "/careers",
  "/contact",
  "/occasions/gifts-for-her",
  "/occasions/gifts-for-him",
  "/policies/faq",
  "/policies/payment",
  "/policies/privacy",
  "/policies/refund",
  "/policies/shipping",
  "/policies/terms",
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = staticPaths.map((path) => ({
    url: absoluteSiteUrl(path || "/"),
    changeFrequency: path === "" ? "weekly" : "monthly",
    priority: path === "" ? 1 : path === "/blog" ? 0.8 : 0.7,
  }));

  try {
    let page = 1;
    let totalPages = 1;

    do {
      const response = await getBlogs({ page, limit: BLOG_PAGE_SIZE });
      const { blogs, pagination } = response.data.data;
      entries.push(
        ...blogs.map((blog) => ({
          url: absoluteSiteUrl(`/blog/${blog.slug}`),
          lastModified: blog.publishedAt,
          changeFrequency: "monthly" as const,
          priority: 0.7,
        })),
      );
      totalPages = pagination.totalPages;
      page += 1;
    } while (page <= totalPages);
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.error("Blog sitemap entries could not be loaded", error);
    }
  }

  return entries;
}

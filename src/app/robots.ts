import type { MetadataRoute } from "next";
import { PRODUCTION_SITE_URL } from "@/lib/site-url";

const PRIVATE_ROUTES = [
  "/admin/",
  "/api/",
  "/auth",
  "/cart",
  "/payment/",
  "/profile",
  "/wishlist",
] as const;

const SEARCH_AND_RETRIEVAL_CRAWLERS = [
  "OAI-SearchBot",
  "Googlebot",
  "Claude-SearchBot",
  "Claude-User",
  "meta-webindexer",
  "meta-externalfetcher",
] as const;

const TRAINING_CRAWLERS = [
  "GPTBot",
  "ClaudeBot",
  "meta-externalagent",
] as const;

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: [...SEARCH_AND_RETRIEVAL_CRAWLERS],
        allow: "/",
        disallow: [...PRIVATE_ROUTES],
      },
      {
        userAgent: [...TRAINING_CRAWLERS],
        disallow: "/",
      },
      {
        userAgent: "*",
        allow: "/",
        disallow: [...PRIVATE_ROUTES],
      },
    ],
    sitemap: `${PRODUCTION_SITE_URL}/sitemap.xml`,
    host: PRODUCTION_SITE_URL,
  };
}

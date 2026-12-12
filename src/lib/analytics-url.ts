/** Only known routes and approved campaign classifications enter analytics URLs. */
const STATIC_ROUTES = new Set([
  "/",
  "/about",
  "/auth",
  "/blog",
  "/careers",
  "/cart",
  "/categories",
  "/contact",
  "/corporate-gifts",
  "/hampers",
  "/occasions",
  "/occasions/gifts-for-her",
  "/occasions/gifts-for-him",
  "/payment/status",
  "/products",
  "/profile",
  "/search",
  "/wishlist",
  "/policies/faq",
  "/policies/payment",
  "/policies/privacy",
  "/policies/refund",
  "/policies/shipping",
  "/policies/terms",
]);

const DYNAMIC_ROUTES = [
  [/^\/products\/[^/]+\/?$/, "/products/[slug]"],
  [/^\/categor(?:y|ies)\/[^/]+\/?$/, "/categories/[slug]"],
  [/^\/blog\/[^/]+\/?$/, "/blog/[slug]"],
] as const;

const APPROVED_SOURCES = new Set([
  "google",
  "facebook",
  "instagram",
  "meta",
  "whatsapp",
  "newsletter",
]);
const APPROVED_MEDIA = new Set([
  "cpc",
  "paid_social",
  "social",
  "email",
  "organic",
  "referral",
]);

export function analyticsRoute(pathname: string): string {
  const path = pathname === "/" ? "/" : pathname.replace(/\/$/, "");
  if (STATIC_ROUTES.has(path)) return path;
  for (const [pattern, route] of DYNAMIC_ROUTES) {
    if (pattern.test(path)) return route;
  }
  return "/other";
}

/** Campaign names, search text, click IDs and arbitrary keys require separate approval. */
export function analyticsPageUrl(href: string): {
  page_path: string;
  page_location: string;
} {
  const url = new URL(href);
  const path = analyticsRoute(url.pathname);
  const safeQuery = new URLSearchParams();
  const source = url.searchParams.get("utm_source")?.toLowerCase();
  const medium = url.searchParams.get("utm_medium")?.toLowerCase();
  if (source && APPROVED_SOURCES.has(source))
    safeQuery.set("utm_source", source);
  if (medium && APPROVED_MEDIA.has(medium)) safeQuery.set("utm_medium", medium);
  const query = safeQuery.toString();
  const page_path = query ? `${path}?${query}` : path;
  return { page_path, page_location: `${url.origin}${page_path}` };
}

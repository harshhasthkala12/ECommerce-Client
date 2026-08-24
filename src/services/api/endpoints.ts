const encodePathSegment = (value: string) => encodeURIComponent(value);

export const ENDPOINTS = {
  HEALTH: "/health",
  PRODUCTS: "/products",
  PRODUCT_BY_SLUG: (slug: string) =>
    `/products/${encodePathSegment(slug)}` as const,
  FEATURED_PRODUCTS: "/products/featured",
  NEW_ARRIVALS: "/products/new-arrivals",
  RELATED_PRODUCTS: (productId: string) =>
    `/products/related/${encodePathSegment(productId)}` as const,

  CATEGORIES: "/categories",
  CATEGORY_TREE: "/categories/tree",
  CATEGORY_BY_SLUG: (slug: string) =>
    `/categories/${encodePathSegment(slug)}` as const,
  CATEGORY_CHILDREN: (slug: string) =>
    `/categories/${encodePathSegment(slug)}/children` as const,
  CATEGORY_PRODUCTS: (slug: string) =>
    `/categories/${encodePathSegment(slug)}/products` as const,

  ORDERS: "/orders",
  CUSTOMERS_ME: "/customers/me",
} as const;

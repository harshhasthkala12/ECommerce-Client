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
  REVIEWS: "/reviews",
  PRODUCT_REVIEWS: (productId: string) =>
    `/reviews/product/${encodePathSegment(productId)}` as const,
  MY_REVIEWS: "/reviews/me",
  REVIEW: (reviewId: string) =>
    `/reviews/${encodePathSegment(reviewId)}` as const,

  BLOGS: "/blogs",
  BLOG_BY_SLUG: (slug: string) => `/blogs/${encodePathSegment(slug)}` as const,
  BLOG_LIKE: (slug: string) =>
    `/blogs/${encodePathSegment(slug)}/like` as const,
  BLOG_COMMENT: (slug: string) =>
    `/blogs/${encodePathSegment(slug)}/comment` as const,

  CATEGORIES: "/categories",
  CATEGORY_TREE: "/categories/tree",
  CATEGORY_BY_SLUG: (slug: string) =>
    `/categories/${encodePathSegment(slug)}` as const,
  CATEGORY_CHILDREN: (slug: string) =>
    `/categories/${encodePathSegment(slug)}/children` as const,
  CATEGORY_PRODUCTS: (slug: string) =>
    `/categories/${encodePathSegment(slug)}/products` as const,

  ORDERS: "/orders",
  PHONEPE_INITIATE: "/payments/phonepe/initiate",
  PHONEPE_STATUS: (orderNumber: string) =>
    `/payments/phonepe/status/${encodePathSegment(orderNumber)}` as const,
  CUSTOMERS_ME: "/customers/me",
  WISHLIST: "/wishlist",
  WISHLIST_PRODUCT: (productId: string) =>
    `/wishlist/${encodePathSegment(productId)}` as const,
} as const;

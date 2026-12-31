/* eslint-disable @typescript-eslint/no-require-imports */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { loader } = require("./checkout-regression.cjs");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");

test("review service uses approved listing and owner endpoints with the API wrapper", async () => {
  const calls = [];
  const apiClient = {
    get: async (...args) => {
      calls.push(["get", ...args]);
      return { data: { data: { reviews: [], pagination: { page: 1, limit: 5, total: 0, totalPages: 0 } } } };
    },
    post: async (...args) => { calls.push(["post", ...args]); return { data: { data: { status: "pending" } } }; },
    put: async (...args) => { calls.push(["put", ...args]); return { data: { data: { status: "pending" } } }; },
    delete: async (...args) => { calls.push(["delete", ...args]); },
  };
  const ENDPOINTS = {
    REVIEWS: "/reviews",
    PRODUCT_REVIEWS: (id) => `/reviews/product/${id}`,
    MY_REVIEWS: "/reviews/me",
    REVIEW: (id) => `/reviews/${id}`,
  };
  const { reviewService } = loader({ "@/services/api": { apiClient, ENDPOINTS } })("@/services/review/review.service");
  const page = await reviewService.product("product-id", 2);
  assert.equal(page.pagination.total, 0);
  assert.equal(calls[0][1], "/reviews/product/product-id");
  assert.deepEqual(calls[0][2].params, { page: 2, limit: 5 });
  await reviewService.mine(1);
  assert.equal(calls[1][1], "/reviews/me");
  const submitted = await reviewService.create("product-id", { rating: 4, comment: " Great " });
  assert.equal(submitted.status, "pending");
  assert.equal(calls[2][2].get("product_id"), "product-id");
  assert.equal(calls[2][2].get("rating"), "4");
  assert.equal(calls[2][2].get("comment"), "Great");
  await reviewService.update("review-id", { rating: 5, comment: "Edited" });
  assert.equal(calls[3][1], "/reviews/review-id");
  assert.equal(calls[3][2].has("product_id"), false);
  await reviewService.remove("review-id");
  assert.equal(calls[4][1], "/reviews/review-id");
});

test("product reviews render loading, error and empty states without inventing a count", () => {
  const states = [
    [{ isPending: true }, "Loading reviews"],
    [{ isError: true, refetch() {} }, "Reviews could not be loaded"],
    [{ data: { reviews: [], pagination: { page: 1, limit: 5, total: 0, totalPages: 0 } } }, "No approved reviews yet"],
  ];
  for (const [query, expected] of states) {
    const { ProductReviews } = loader({
      "next/image": () => null,
      "next/link": ({ children }) => React.createElement("a", null, children),
      "next/navigation": { useRouter: () => ({ refresh() {} }) },
      "react-hot-toast": { error() {} },
      "@/features/auth/store/auth-hooks": { useAuthStatus: () => "unauthenticated" },
      "@/services/review/review.service": { reviewService: {} },
      "@tanstack/react-query": {
        useQueryClient: () => ({ invalidateQueries() {} }),
        useQuery: () => query,
        useInfiniteQuery: () => ({}),
        useMutation: () => ({ isPending: false }),
      },
    })("@/components/product/Reviews/ProductReviews");
    const html = renderToStaticMarkup(React.createElement(ProductReviews, { productId: "id", rating: 0 }));
    assert.match(html, new RegExp(expected));
    assert.match(html, /Log in to write a review/);
    assert.doesNotMatch(html, /Write a Review<\/button>/);
  }
});

test("owners see moderation status and management controls", () => {
  const ownReview = { _id: "review-id", product_id: "id", customer_name: "Alice", rating: 4, comment: "Nice", images: [], status: "pending", createdAt: "2026-01-01T00:00:00.000Z" };
  const { ProductReviews } = loader({
    "next/image": () => null,
    "next/link": ({ children }) => React.createElement("a", null, children),
    "next/navigation": { useRouter: () => ({ refresh() {} }) },
    "react-hot-toast": { error() {} },
    "@/features/auth/store/auth-hooks": { useAuthStatus: () => "authenticated" },
    "@/services/review/review.service": { reviewService: {} },
    "@tanstack/react-query": {
      useQueryClient: () => ({ invalidateQueries() {} }),
      useQuery: () => ({ data: { reviews: [], pagination: { page: 1, limit: 5, total: 0, totalPages: 0 } } }),
      useInfiniteQuery: () => ({ isSuccess: true, data: { pages: [{ reviews: [ownReview] }] }, hasNextPage: false }),
      useMutation: () => ({ isPending: false }),
    },
  })("@/components/product/Reviews/ProductReviews");
  const html = renderToStaticMarkup(React.createElement(ProductReviews, { productId: "id", rating: 0 }));
  assert.match(html, /Your review/);
  assert.match(html, /pending/);
  assert.match(html, /Edit/);
  assert.match(html, /Delete/);
  assert.doesNotMatch(html, /Log in to write a review/);
});

test("authenticated customers without a review can start a submission", () => {
  const { ProductReviews } = loader({
    "next/image": () => null,
    "next/link": ({ children }) => React.createElement("a", null, children),
    "next/navigation": { useRouter: () => ({ refresh() {} }) },
    "react-hot-toast": { error() {} },
    "@/features/auth/store/auth-hooks": { useAuthStatus: () => "authenticated" },
    "@/services/review/review.service": { reviewService: {} },
    "@tanstack/react-query": {
      useQueryClient: () => ({ invalidateQueries() {} }),
      useQuery: () => ({ data: { reviews: [], pagination: { page: 1, limit: 5, total: 0, totalPages: 0 } } }),
      useInfiniteQuery: () => ({ isSuccess: true, data: { pages: [{ reviews: [] }] }, hasNextPage: false }),
      useMutation: () => ({ isPending: false }),
    },
  })("@/components/product/Reviews/ProductReviews");
  const html = renderToStaticMarkup(React.createElement(ProductReviews, { productId: "id", rating: 0 }));
  assert.match(html, /Write a Review/);
  assert.doesNotMatch(html, /Log in to write a review/);
});

test("missing or invalid product ratings render a safe zero and empty stars", () => {
  const { ProductReviews } = loader({
    "next/image": () => null,
    "next/link": ({ children }) => React.createElement("a", null, children),
    "next/navigation": { useRouter: () => ({ refresh() {} }) },
    "react-hot-toast": { error() {} },
    "@/features/auth/store/auth-hooks": { useAuthStatus: () => "unauthenticated" },
    "@/services/review/review.service": { reviewService: {} },
    "@tanstack/react-query": {
      useQueryClient: () => ({ invalidateQueries() {} }),
      useQuery: () => ({ isPending: true }),
      useInfiniteQuery: () => ({}),
      useMutation: () => ({ isPending: false }),
    },
  })("@/components/product/Reviews/ProductReviews");
  for (const rating of [undefined, null, "unrated", "4.5", NaN, Infinity, -Infinity]) {
    const html = renderToStaticMarkup(React.createElement(ProductReviews, { productId: "id", rating }));
    assert.match(html, />0\.0<\/strong>/);
    assert.match(html, /aria-label="0 out of 5 stars"/);
  }
  const html = renderToStaticMarkup(React.createElement(ProductReviews, { productId: "id", rating: 4.3 }));
  assert.match(html, />4\.3<\/strong>/);
  assert.match(html, /aria-label="4.3 out of 5 stars"/);
});

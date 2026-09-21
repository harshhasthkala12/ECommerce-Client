/* Disposable read-only catalog server for the real Next.js UI browser test. */
/* eslint-disable @typescript-eslint/no-require-imports */
const http = require("node:http");
const primary = "/images/banner/mobile1.webp",
  second = "/images/banner/mobile2.webp",
  third = "/images/banner/mobile3.webp";
const variant = (sku, attributes, price, imageUrl, isActive = true) => ({
  sku,
  name: `Option ${sku}`,
  attributes,
  price,
  imageUrl,
  isActive,
  isAvailable: true,
});
const product = (slug, variants, pricing = 49.95) => ({
  _id: require("node:crypto")
    .createHash("sha256")
    .update(slug)
    .digest("hex")
    .slice(0, 24),
  productId: slug,
  name: `Test ${slug}`,
  slug,
  pricing,
  variants,
  images: [
    { url: third, position: 3 },
    { url: primary, position: 1 },
    { url: second, position: 2 },
    { url: third, position: 4 },
  ],
  customization: { text: true, images: true, spotifyLink: true },
  isAvailable: true,
  isFeatured: false,
  attributes: [],
  category: "Gifts",
  tags: [],
  seo: { keywords: [] },
  ratings: { average: 4.5, distribution: {} },
  reviewCount: 2,
  createdAt: "2026-09-17T00:00:00.000Z",
  updatedAt: "2026-09-17T00:00:00.000Z",
  shortDescription: "Browser fixture",
  longDescription: "Browser fixture",
});
const products = [
  product("fixture-multiple", [
    variant("SR", { Size: "Small", Color: "Red" }, 123.45, third),
    variant("LR", { Size: "Large", Color: "Red" }, 234.56, undefined),
    variant(
      "LB",
      { Size: "Large", Color: "Blue" },
      0,
      "/images/banner/mobile4.webp",
    ),
  ]),
  product("fixture-single", [variant("ONE", {}, 89.95, second)]),
  product("fixture-ordinary", [variant("DEFAULT", {}, 49.95, undefined)]),
  product("test-custom-gift", [variant("CUSTOM", {}, 100, undefined)], 100),
  product("fixture-inactive", [
    variant("OFF", { Size: "Small" }, 10, third, false),
  ]),
];
http
  .createServer((request, response) => {
    response.setHeader(
      "Access-Control-Allow-Origin",
      request.headers.origin ?? "*",
    );
    response.setHeader("Access-Control-Allow-Credentials", "true");
    response.setHeader(
      "Access-Control-Allow-Headers",
      "authorization,content-type,idempotency-key,x-order-access-token",
    );
    response.setHeader("Access-Control-Allow-Methods", "GET,OPTIONS");
    response.setHeader("Content-Type", "application/json");
    if (request.method === "OPTIONS") {
      response.writeHead(204);
      response.end();
      return;
    }
    // Order writes must be intercepted in Chrome, never sent to a real backend.
    if (request.method !== "GET") {
      response.writeHead(405);
      response.end(JSON.stringify({ message: "Fixture server is read only" }));
      return;
    }
    const path = new URL(request.url, "http://localhost").pathname;
    let data = [];
    if (path === "/health") data = { status: "ok" };
    else if (path === "/products")
      data = {
        products,
        pagination: {
          total: products.length,
          page: 1,
          limit: 20,
          totalPages: 1,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      };
    else if (path.startsWith("/products/related/")) data = [];
    else if (path === "/products/featured" || path === "/products/new-arrivals")
      data = [];
    else if (path.startsWith("/products/")) {
      data = products.find(
        (p) => p.slug === decodeURIComponent(path.slice("/products/".length)),
      );
      if (!data) {
        response.writeHead(404);
        response.end(JSON.stringify({ message: "Missing fixture" }));
        return;
      }
    }
    response.end(JSON.stringify({ success: true, data }));
  })
  .listen(18080, "127.0.0.1", () =>
    console.log(
      "Catalog fixtures at http://127.0.0.1:18080; no order writes allowed",
    ),
  );

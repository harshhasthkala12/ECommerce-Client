/* Execute the real SEO TypeScript modules with the installed compiler. */
/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");
const { test } = require("node:test");

const root = path.resolve(__dirname, "..");
process.env.NEXT_PUBLIC_SITE_URL = "https://harshhasthkala.com";

function loader(stubs = {}) {
  const cache = new Map();
  function load(request, parent = path.join(root, "entry.cjs")) {
    if (request in stubs) return stubs[request];
    if (!request.startsWith("@/") && !request.startsWith("."))
      return Module.createRequire(parent)(request);
    let filename = request.startsWith("@/")
      ? path.join(root, "src", request.slice(2))
      : path.resolve(path.dirname(parent), request);
    filename = [
      filename,
      `${filename}.ts`,
      `${filename}.tsx`,
      path.join(filename, "index.ts"),
    ].find((name) => fs.existsSync(name) && fs.statSync(name).isFile());
    if (!filename) throw new Error(`Cannot resolve ${request}`);
    if (cache.has(filename)) return cache.get(filename).exports;
    const loadedModule = { exports: {} };
    cache.set(filename, loadedModule);
    const code = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
      },
    }).outputText;
    new Function("require", "module", "exports", code)(
      (name) => load(name, filename),
      loadedModule,
      loadedModule.exports,
    );
    return loadedModule.exports;
  }
  return load;
}

const variant = (sku, price, extra = {}) => ({
  sku,
  name: `Option ${sku}`,
  attributes: { size: sku },
  price,
  isActive: true,
  isAvailable: true,
  ...extra,
});

const product = (extra = {}) => ({
  _id: "507f1f77bcf86cd799439011",
  productId: "HHK-GIFT-001",
  name: "Personalized Photo Frame",
  slug: "personalized-photo-frame",
  shortDescription: "A handcrafted <strong>photo frame</strong> made for you.",
  longDescription: "Long product description.",
  category: "Frames",
  images: [
    {
      url: "https://cdn.example.com/frame.jpg",
      altText: "Personalized photo frame on a table",
      position: 1,
    },
  ],
  variants: [variant("SMALL", 799)],
  attributes: [],
  customization: { text: true, images: true, spotifyLink: false },
  pricing: 999,
  seo: { keywords: ["photo frame"] },
  tags: ["personalized"],
  ratings: { average: 0, distribution: {} },
  reviewCount: 0,
  isAvailable: true,
  isFeatured: false,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-10-01T00:00:00Z",
  ...extra,
});

test("normal and discounted products use the actual customer-facing variant price", () => {
  const { buildProductJsonLd } = loader()("@/lib/seo");
  const data = buildProductJsonLd(product());
  assert.equal(data["@type"], "Product");
  assert.equal(data.sku, "HHK-GIFT-001");
  assert.equal(data.offers.price, "799.00");
  assert.equal(data.offers.priceCurrency, "INR");
  assert.equal(data.offers.availability, "https://schema.org/InStock");
  assert.equal(JSON.stringify(data).includes("999.00"), false);
  assert.equal(data.description.includes("<strong>"), false);
});

test("multiple variants become accurate offers and inactive variants are excluded", () => {
  const { buildProductJsonLd } = loader()("@/lib/seo");
  const data = buildProductJsonLd(
    product({
      variants: [
        variant("SMALL", 799),
        variant("LARGE", 1099, { isAvailable: false }),
        variant("RETIRED", 599, { isActive: false }),
      ],
    }),
  );
  assert.deepEqual(
    data.offers.map(({ sku, price, availability }) => ({
      sku,
      price,
      availability,
    })),
    [
      {
        sku: "SMALL",
        price: "799.00",
        availability: "https://schema.org/InStock",
      },
      {
        sku: "LARGE",
        price: "1099.00",
        availability: "https://schema.org/OutOfStock",
      },
    ],
  );
});

test("out-of-stock products map every offer to Schema.org OutOfStock", () => {
  const { buildProductJsonLd } = loader()("@/lib/seo");
  const data = buildProductJsonLd(
    product({
      isAvailable: false,
      variants: [variant("A", 100), variant("B", 200)],
    }),
  );
  assert.ok(
    data.offers.every(
      (offer) => offer.availability === "https://schema.org/OutOfStock",
    ),
  );
});

test("ratings require a consistent genuine aggregate and reviews are never invented", () => {
  const { buildProductJsonLd } = loader()("@/lib/seo");
  const missing = buildProductJsonLd(
    product({ ratings: { average: 4.8, distribution: {} }, reviewCount: 12 }),
  );
  assert.equal(missing.aggregateRating, undefined);
  assert.equal(missing.review, undefined);

  const genuine = buildProductJsonLd(
    product({
      ratings: {
        average: 4.5,
        distribution: { "5": 8, "4": 2, "3": 0, "2": 0, "1": 0 },
      },
      reviewCount: 10,
    }),
  );
  assert.deepEqual(genuine.aggregateRating, {
    "@type": "AggregateRating",
    ratingValue: 4.5,
    bestRating: 5,
    worstRating: 1,
    reviewCount: 10,
  });
  assert.equal(genuine.review, undefined);
});

test("invalid product and price data does not produce misleading Product markup", () => {
  const { buildProductJsonLd } = loader()("@/lib/seo");
  assert.equal(buildProductJsonLd(product({ name: "" })), null);
  assert.equal(
    buildProductJsonLd(product({ variants: [variant("BAD", Number.NaN)] })),
    null,
  );
  assert.equal(
    buildProductJsonLd(product({ variants: [variant("DUP", 1), variant("DUP", 2)] })),
    null,
  );
});

test("JSON-LD serialization neutralizes script injection characters", () => {
  const { serializeJsonLd } = loader()("@/lib/seo");
  const serialized = serializeJsonLd({ name: "</script><script>alert(1)</script>" });
  assert.equal(serialized.includes("</script>"), false);
  assert.match(serialized, /\\u003c\/script>/);
  assert.equal(JSON.parse(serialized).name, "</script><script>alert(1)</script>");
});

test("canonical URLs encode slugs, ignore tracking, preserve pagination, and noindex filters", () => {
  const { canonicalProductUrl, catalogIndexing } = loader()("@/lib/seo");
  assert.equal(
    canonicalProductUrl({ slug: "gift / frame" }),
    "https://harshhasthkala.com/products/gift%20%2F%20frame",
  );
  const page = catalogIndexing("/products", { page: "2", utm_source: "ad" });
  assert.equal(
    page.alternates.canonical,
    "https://harshhasthkala.com/products?page=2",
  );
  assert.equal(page.robots.index, true);
  const filtered = catalogIndexing("/products", { sort: "price_asc" });
  assert.equal(filtered.alternates.canonical, "https://harshhasthkala.com/products");
  assert.equal(filtered.robots.index, false);
  assert.equal(filtered.robots.follow, true);
});

test("robots separates search and retrieval crawlers from training crawlers", () => {
  const robots = loader()("@/app/robots").default();
  const rules = Array.isArray(robots.rules) ? robots.rules : [robots.rules];
  const ruleFor = (userAgent) =>
    rules.find(({ userAgent: configuredAgent }) =>
      Array.isArray(configuredAgent)
        ? configuredAgent.includes(userAgent)
        : configuredAgent === userAgent,
    );
  const privateRoutes = [
    "/admin/",
    "/api/",
    "/auth",
    "/cart",
    "/payment/",
    "/profile",
    "/wishlist",
  ];
  const publicRoutes = [
    "/_next/",
    "/blog",
    "/categories",
    "/occasions",
    "/products",
    "/sitemap.xml",
  ];

  for (const userAgent of [
    "OAI-SearchBot",
    "Googlebot",
    "Claude-SearchBot",
    "Claude-User",
    "meta-webindexer",
    "meta-externalfetcher",
    "*",
  ]) {
    const rule = ruleFor(userAgent);
    assert.ok(rule, `missing robots rule for ${userAgent}`);
    assert.equal(rule.allow, "/");
    assert.deepEqual(rule.disallow, privateRoutes);
    for (const route of publicRoutes) {
      assert.equal(rule.disallow.includes(route), false);
    }
  }

  for (const userAgent of ["GPTBot", "ClaudeBot", "meta-externalagent"]) {
    const rule = ruleFor(userAgent);
    assert.ok(rule, `missing training-crawler rule for ${userAgent}`);
    assert.equal(rule.allow, undefined);
    assert.equal(rule.disallow, "/");
  }

  assert.equal(robots.sitemap, "https://harshhasthkala.com/sitemap.xml");
  assert.equal(robots.host, "https://harshhasthkala.com");
});

test("sitemap XML is escaped, deduplicated, canonical, and excludes private routes", () => {
  const {
    sitemapIndexXml,
    sitemapUrlSetXml,
    staticSitemapEntries,
    sitemapPageCount,
  } = loader()("@/lib/sitemap");
  const index = sitemapIndexXml([
    "/sitemaps/products-1.xml",
    "/sitemaps/products-1.xml",
  ]);
  assert.equal((index.match(/<sitemap>/g) || []).length, 1);
  assert.match(index, /https:\/\/harshhasthkala\.com\/sitemaps\/products-1\.xml/);
  assert.equal(sitemapPageCount(101), 2);

  const entries = staticSitemapEntries();
  assert.ok(entries.some(({ loc }) => loc === "https://harshhasthkala.com/products"));
  for (const privatePath of ["/auth", "/cart", "/profile", "/wishlist"]) {
    assert.equal(entries.some(({ loc }) => loc.endsWith(privatePath)), false);
  }
  const xml = sitemapUrlSetXml([
    { loc: "https://harshhasthkala.com/products/a?x=1&y=2" },
  ]);
  assert.match(xml, /x=1&amp;y=2/);
});

test("a missing product still triggers the route's real not-found boundary", async () => {
  const { ApiError } = loader()("@/services/api/errors");
  const load = loader({
    "next/link": { __esModule: true, default: () => null },
    "next/navigation": {
      notFound: () => {
        throw new Error("NOT_FOUND");
      },
    },
    "@/components/product": {},
    "@/components/seo": { JsonLd: () => null },
    "@/lib/seo": { buildProductMetadata: () => ({}) },
    "@/services/api/errors": { ApiError },
    "./product-data": {
      getProduct: async () => {
        throw new ApiError({
          message: "Missing product",
          status: 404,
          code: "PRODUCT_NOT_FOUND",
        });
      },
    },
  });
  const page = load("@/app/products/[slug]/page");
  await assert.rejects(
    page.generateMetadata({ params: Promise.resolve({ slug: "missing" }) }),
    /NOT_FOUND/,
  );
});

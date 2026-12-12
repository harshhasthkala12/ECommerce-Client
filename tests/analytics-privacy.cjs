/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const { test } = require("node:test");

const root = path.resolve(__dirname, "..");
const source = fs.readFileSync(
  path.join(root, "src/lib/analytics-url.ts"),
  "utf8",
);
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText;
const loaded = { exports: {} };
new Function("module", "exports", compiled)(loaded, loaded.exports);
const { analyticsPageUrl } = loaded.exports;

test("payment and authentication URLs never forward order or return parameters", () => {
  const payment = analyticsPageUrl(
    "https://harshhasthkala.com/payment/status?orderNumber=ORD-20261212-ABCDEF123456&token=private#otp=123456",
  );
  const auth = analyticsPageUrl(
    "https://harshhasthkala.com/auth?returnTo=%2Fsearch%3Fq%3Dalice%40example.com&otp=123456",
  );
  assert.deepEqual(payment, {
    page_path: "/payment/status",
    page_location: "https://harshhasthkala.com/payment/status",
  });
  assert.deepEqual(auth, {
    page_path: "/auth",
    page_location: "https://harshhasthkala.com/auth",
  });
});

test("approved source and medium survive while free-form campaign and click IDs do not", () => {
  const page = analyticsPageUrl(
    "https://harshhasthkala.com/products?utm_source=Google&utm_medium=CPC&utm_campaign=alice%40example.com&fbclid=click-value&gclid=click-value&phone=9876543210",
  );
  assert.deepEqual(page, {
    page_path: "/products?utm_source=google&utm_medium=cpc",
    page_location:
      "https://harshhasthkala.com/products?utm_source=google&utm_medium=cpc",
  });
  const unknown = analyticsPageUrl(
    "https://harshhasthkala.com/products?utm_source=alice&utm_medium=9876543210",
  );
  assert.equal(unknown.page_path, "/products");
});

test("user-controlled search and dynamic route segments become safe route templates", () => {
  assert.deepEqual(
    analyticsPageUrl(
      "https://harshhasthkala.com/search?q=alice%40example.com#phone=9876543210",
    ),
    {
      page_path: "/search",
      page_location: "https://harshhasthkala.com/search",
    },
  );
  assert.equal(
    analyticsPageUrl("https://harshhasthkala.com/products/alice%40example.com")
      .page_path,
    "/products/[slug]",
  );
  assert.equal(
    analyticsPageUrl("https://harshhasthkala.com/private/9876543210").page_path,
    "/other",
  );
});

test("page tracking and search lists use sanitized values", () => {
  const pageTracker = fs.readFileSync(
    path.join(root, "src/components/analytics/PageTracker.tsx"),
    "utf8",
  );
  const trackers = fs.readFileSync(
    path.join(root, "src/components/analytics/EcommerceTrackers.tsx"),
    "utf8",
  );
  const searchPage = fs.readFileSync(
    path.join(root, "src/app/search/page.tsx"),
    "utf8",
  );
  assert.match(pageTracker, /analyticsPageUrl\(window\.location\.href\)/);
  assert.doesNotMatch(pageTracker, /page_location: window\.location\.href/);
  assert.match(trackers, /pushEvent\(\{ event: "search" \}\)/);
  assert.match(searchPage, /itemListName="Search results"/);
  assert.doesNotMatch(searchPage, /itemListName=\{`Search results:/);
});

test("footer brand icons are bundled and CSP only adds the Firebase Auth origin", () => {
  const footer = fs.readFileSync(
    path.join(root, "src/components/layouts/Footer/Footer.tsx"),
    "utf8",
  );
  const csp = fs.readFileSync(path.join(root, "next.config.ts"), "utf8");
  assert.doesNotMatch(footer, /simple-icons:/);
  assert.match(footer, /SiInstagram/);
  assert.match(footer, /SiWhatsapp/);
  assert.match(footer, /FaAmazon/);
  assert.match(footer, /FlipkartIcon/);
  assert.match(csp, /script-src[^\n]*https:\/\/apis\.google\.com/);
  assert.doesNotMatch(csp, /unpkg\.com|cdn\.jsdelivr\.net|api\.unisvg\.com/);
});

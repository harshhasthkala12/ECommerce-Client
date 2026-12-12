/* Phase 1 Purchase tracking & PhonePe confirmation gating regression tests. */
/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");
const { test } = require("node:test");

const root = path.resolve(__dirname, "..");
process.env.NEXT_PUBLIC_META_PIXEL_ID = "206264725775944";

function browser(storage, pathname = "/") {
  return {
    localStorage: storage.localStorage,
    dataLayer: [],
    location: {
      origin: "https://harshhasthkala.com",
      pathname,
      search: pathname === "/payment/status" ? "?orderNumber=ORD-1&token=private" : "",
      hash: "",
    },
  };
}

function metaPurchases(win) {
  return win.dataLayer.filter(
    (entry) => entry.event === "meta_pixel_event" && entry.meta_event_name === "Purchase",
  );
}

function createStorage() {
  const values = new Map();
  return {
    values,
    localStorage: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: (key) => values.delete(key),
    },
  };
}

function loadAnalytics(windowObj) {
  global.window = windowObj;
  const cache = new Map();
  function load(request, parent = path.join(root, "entry.cjs")) {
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
  return load("@/lib/analytics");
}

function makeOrder(orderNumber = "ORD-20261210-ABCDEF123456") {
  return {
    orderNumber,
    status: "pending",
    customer: {
      customerName: "Priya Sharma",
      guestEmail: "priya@example.com",
      guestPhone: "+919876543210",
    },
    pricing: {
      currency: "INR",
      subtotal: 1200,
      discount: 100,
      shippingFee: 0,
      grandTotal: 1100,
    },
    shipping: {
      fullName: "Priya Sharma",
      phone: "+919876543210",
      email: "priya@example.com",
      addressLine1: "42 MG Road",
      city: "Jabalpur",
      state: "Madhya Pradesh",
      postalCode: "482001",
      country: "IN",
    },
    billing: {
      fullName: "Priya Sharma",
      phone: "+919876543210",
      email: "priya@example.com",
      addressLine1: "42 MG Road",
      city: "Jabalpur",
      state: "Madhya Pradesh",
      postalCode: "482001",
      country: "IN",
    },
    payment: {
      method: "upi",
      status: "pending",
      onlineAmount: 1100,
      codAmount: 0,
    },
    timeline: [{ status: "pending", timestamp: "2026-12-10T08:00:00.000Z" }],
    items: [
      {
        variantSnapshot: {
          sku: "FRAME-A4-BLK",
          name: "Custom Acrylic Frame",
          price: 600,
          attributes: { Size: "A4", Color: "Black" },
        },
        quantity: 2,
        subtotal: 1200,
        customization: { text: "Happy Anniversary" },
      },
    ],
    createdAt: "2026-12-10T08:00:00.000Z",
    updatedAt: "2026-12-10T08:00:00.000Z",
  };
}

test("COD trackPurchase emits deterministic event_id once across retries and page reloads", () => {
  const storage = createStorage();
  const win1 = browser(storage);
  const analytics1 = loadAnalytics(win1);
  const order = makeOrder("ORD-20261210-COD111111111");

  analytics1.trackPurchase(order);
  analytics1.trackPurchase(order);

  const purchases1 = win1.dataLayer.filter((e) => e.event === "purchase");
  assert.equal(purchases1.length, 1);
  assert.equal(metaPurchases(win1).length, 1);
  assert.equal(metaPurchases(win1)[0].meta_event_id, "purchase_ORD-20261210-COD111111111");
  assert.deepEqual(purchases1[0].ecommerce, {
    event_id: "purchase_ORD-20261210-COD111111111",
    transaction_id: "ORD-20261210-COD111111111",
    value: 1100,
    currency: "INR",
    shipping: 0,
    items: [
      {
        item_id: "FRAME-A4-BLK",
        item_name: "Custom Acrylic Frame",
        item_variant: "FRAME-A4-BLK",
        price: 600,
        quantity: 2,
      },
    ],
  });

  // Simulate full browser reload with fresh module + dataLayer
  const win2 = browser(storage);
  const analytics2 = loadAnalytics(win2);
  analytics2.trackPurchase(order);
  assert.equal(
    win2.dataLayer.filter((e) => e.event === "purchase").length,
    0,
  );
  assert.equal(metaPurchases(win2).length, 0);
  delete global.window;
});

test("savePendingPurchase stores zero customer PII and fires Purchase only on completion", () => {
  const storage = createStorage();
  const win = browser(storage, "/payment/status");
  const analytics = loadAnalytics(win);
  const order = makeOrder("ORD-20261210-UPI222222222");

  analytics.savePendingPurchase(order, 1700000000000);
  assert.equal(win.dataLayer.length, 0);

  const rawPending = storage.values.get("hhk.analytics.pending_purchases.v1");
  assert.ok(rawPending);
  for (const pii of [
    "Priya",
    "priya@example.com",
    "9876543210",
    "MG Road",
    "Jabalpur",
    "Happy Anniversary",
  ]) {
    assert.equal(rawPending.includes(pii), false, `Must not store PII: ${pii}`);
  }

  // Confirmed payment on /payment/status
  const fired = analytics.trackPendingPurchase(
    order.orderNumber,
    1700000005000,
  );
  assert.equal(fired, true);
  const purchases = win.dataLayer.filter((e) => e.event === "purchase");
  assert.equal(purchases.length, 1);
  const meta = metaPurchases(win);
  assert.equal(meta.length, 1);
  assert.equal(meta[0].meta_pixel_id, "206264725775944");
  assert.equal(meta[0].meta_event_id, "purchase_ORD-20261210-UPI222222222");
  assert.equal(meta[0].meta_page_url, "https://harshhasthkala.com/");
  assert.deepEqual(meta[0].meta_event_params, {
    content_type: "product",
    content_ids: ["FRAME-A4-BLK"],
    contents: [{ id: "FRAME-A4-BLK", quantity: 2 }],
    value: 1100,
    currency: "INR",
  });
  assert.doesNotMatch(JSON.stringify(meta), /Priya|priya@|9876543210|MG Road|private|orderNumber|Happy Anniversary/);
  assert.equal(
    purchases[0].ecommerce.event_id,
    "purchase_ORD-20261210-UPI222222222",
  );
  assert.equal(
    purchases[0].ecommerce.transaction_id,
    "ORD-20261210-UPI222222222",
  );
  assert.equal(
    storage.values.has("hhk.analytics.pending_purchases.v1"),
    false,
  );

  // Refresh /payment/status after completion must not emit a duplicate Purchase
  const winReload = browser(storage, "/payment/status");
  const analyticsReload = loadAnalytics(winReload);
  assert.equal(
    analyticsReload.trackPendingPurchase(order.orderNumber, 1700000010000),
    false,
  );
  assert.equal(
    winReload.dataLayer.filter((e) => e.event === "purchase").length,
    0,
  );
  assert.equal(metaPurchases(winReload).length, 0);
  delete global.window;
});

test("pending, failed, expired, stale, and refunded outcomes do not create Meta Purchase", () => {
  const storage = createStorage();
  const win = browser(storage, "/payment/status");
  const analytics = loadAnalytics(win);
  const order = makeOrder("ORD-20261210-EXP333333333");

  analytics.savePendingPurchase(order, 1700000000000);
  // Pending and failed attempts retain a snapshot for a later successful retry.
  assert.equal(metaPurchases(win).length, 0);
  assert.equal(win.dataLayer.length, 0);
  assert.ok(analytics.readPendingPurchase(order.orderNumber, 1700000005000));
  analytics.clearPendingPurchase(order.orderNumber);

  assert.equal(
    analytics.trackPendingPurchase(order.orderNumber, 1700000005000),
    false,
  );
  assert.equal(win.dataLayer.length, 0);
  assert.equal(metaPurchases(win).length, 0);

  // Stale entry (> 24h) is ignored without emitting
  analytics.savePendingPurchase(order, 1700000000000);
  assert.equal(
    analytics.trackPendingPurchase(
      order.orderNumber,
      1700000000000 + 25 * 60 * 60_000,
    ),
    false,
  );
  assert.equal(win.dataLayer.length, 0);
  assert.equal(metaPurchases(win).length, 0);
  delete global.window;
});

test("failed data-layer enqueue retains pending Purchase for retry", () => {
  const storage = createStorage();
  const win = browser(storage, "/payment/status");
  const analytics = loadAnalytics(win);
  const order = makeOrder("ORD-20261210-RETRY44444444");
  analytics.savePendingPurchase(order, 1700000000000);
  let failOnce = true;
  win.dataLayer.push = function (...entries) {
    if (failOnce && entries.some((entry) => entry.event === "meta_pixel_event")) {
      failOnce = false;
      throw new Error("simulated data-layer failure");
    }
    return Array.prototype.push.apply(this, entries);
  };
  assert.equal(analytics.trackPendingPurchase(order.orderNumber, 1700000005000), false);
  assert.ok(analytics.readPendingPurchase(order.orderNumber, 1700000005000));
  assert.equal(metaPurchases(win).length, 0);
  assert.equal(analytics.trackPendingPurchase(order.orderNumber, 1700000006000), true);
  assert.equal(metaPurchases(win).length, 1);
  assert.equal(analytics.readPendingPurchase(order.orderNumber, 1700000006000), null);
  delete global.window;
});

test("CheckoutModal and PaymentStatusPage enforce PhonePe Purchase gating and no secret console log", () => {
  const modal = fs.readFileSync(
    path.join(root, "src/features/checkout/components/CheckoutModal.tsx"),
    "utf8",
  );
  const statusPage = fs.readFileSync(
    path.join(root, "src/features/payment/components/PaymentStatusPage.tsx"),
    "utf8",
  );

  assert.doesNotMatch(modal, /console\.log\(\s*secret\s*\)/);
  assert.doesNotMatch(modal, /console\.log\(\s*['"]trigger order email['"]\s*\)/);
  assert.match(modal, /triggerOrderEmails\(response\.order\)/);

  const onlineIdx = modal.indexOf(
    "if (isOnlinePaymentMethod(values.paymentMethod))",
  );
  const trackPurchaseIdx = modal.indexOf("trackPurchase(response.order)");
  assert.ok(onlineIdx > -1 && trackPurchaseIdx > onlineIdx);
  const onlineBranch = modal.slice(onlineIdx, trackPurchaseIdx);
  assert.match(onlineBranch, /savePendingPurchase\(response\.order\)/);
  assert.doesNotMatch(onlineBranch, /trackPurchase\(/);

  const completedIdx = statusPage.indexOf('response.state === "COMPLETED"');
  const trackPendingIdx = statusPage.indexOf(
    "trackPendingPurchase(paymentRecovery.orderNumber)",
  );
  assert.ok(completedIdx > -1 && trackPendingIdx > completedIdx);
  assert.match(statusPage, /response\.paymentStatus !== "refunded"/);
  assert.match(statusPage, /clearPendingPurchase\(paymentRecovery\.orderNumber\)/);
  assert.doesNotMatch(`${modal}\n${statusPage}`, /fbq\(|fbevents\.js/);
});

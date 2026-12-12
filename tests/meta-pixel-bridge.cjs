/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const { test } = require("node:test");

const source = fs.readFileSync(
  path.join(__dirname, "../src/lib/gtm.ts"),
  "utf8",
);
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText;

function loadBridge(id, browser = true) {
  const priorId = process.env.NEXT_PUBLIC_META_PIXEL_ID;
  const priorWindow = global.window;
  if (id === undefined) delete process.env.NEXT_PUBLIC_META_PIXEL_ID;
  else process.env.NEXT_PUBLIC_META_PIXEL_ID = id;
  if (browser)
    global.window = {
      dataLayer: [],
      location: {
        origin: "https://harshhasthkala.com",
        pathname: "/",
        search: "",
        hash: "",
      },
    };
  else delete global.window;
  const loadedModule = { exports: {} };
  try {
    new Function("module", "exports", "process", compiled)(
      loadedModule,
      loadedModule.exports,
      process,
    );
    return { pushEvent: loadedModule.exports.pushEvent, window: global.window };
  } finally {
    if (priorId === undefined) delete process.env.NEXT_PUBLIC_META_PIXEL_ID;
    else process.env.NEXT_PUBLIC_META_PIXEL_ID = priorId;
    global.window = priorWindow;
  }
}

test("Meta bridge maps events and allowlists parameters on a normal URL", () => {
  const { pushEvent, window: browser } = loadBridge("206264725775944");
  const previousWindow = global.window;
  global.window = browser;
  try {
    pushEvent({ event: "page_view", page_location: "https://example.com/search?q=alice@example.com" });
    pushEvent({ event: "search", search_term: "alice@example.com" });
    pushEvent({
      event: "add_to_cart",
      ecommerce: {
        currency: "INR",
        value: 500,
        items: [{ item_id: "SKU-1", item_name: "Frame", price: 500, quantity: 2 }],
        email: "alice@example.com",
      },
    });
    pushEvent({
      event: "purchase",
      ecommerce: {
        event_id: "purchase_ORD-1",
        transaction_id: "ORD-1",
        currency: "INR",
        value: 1000,
        items: [{ item_id: "SKU-1", quantity: 2 }],
      },
    });
    const meta = browser.dataLayer.filter((entry) => entry.event === "meta_pixel_event");
    assert.deepEqual(meta.map((entry) => entry.meta_event_name), [
      "PageView", "Search", "AddToCart", "Purchase",
    ]);
    assert.deepEqual(meta[2].meta_event_params, {
      content_type: "product",
      content_ids: ["SKU-1"],
      contents: [{ id: "SKU-1", quantity: 2 }],
      value: 500,
      currency: "INR",
    });
    assert.equal(meta[3].meta_event_id, "purchase_ORD-1");
    assert.ok(meta.every((entry) => entry.meta_pixel_id === "206264725775944"));
    assert.ok(meta.every((entry) => entry.meta_page_url === "https://harshhasthkala.com/"));
    assert.doesNotMatch(JSON.stringify(meta), /alice@example.com|page_location|search_term/);
  } finally {
    global.window = previousWindow;
  }
});

test("Missing or invalid public ID does not create a Meta event", () => {
  for (const id of [undefined, "<YOUR-PIXEL-ID>", "123<script>"]) {
    const { pushEvent, window: browser } = loadBridge(id);
    const previousWindow = global.window;
    global.window = browser;
    try {
      pushEvent({ event: "page_view" });
      assert.equal(browser.dataLayer.length, 1);
    } finally {
      global.window = previousWindow;
    }
  }
});

test("attribution and product query URLs do not suppress Meta ecommerce events or leak URL data", () => {
  const { pushEvent, window: browser } = loadBridge("206264725775944");
  const previousWindow = global.window;
  const previousDocument = global.document;
  global.window = browser;
  try {
    global.document = { referrer: "https://ads.example/?email=alice%40example.com" };
    browser.location.search = "?fbclid=attribution&email=alice%40example.com";
    browser.location.hash = "#token=secret-token";
    pushEvent({
      event: "page_view",
      page_location: "https://harshhasthkala.com/?email=alice%40example.com",
    });
    browser.location.pathname = "/products/frame";
    pushEvent({
      event: "view_item",
      ecommerce: {
        currency: "INR", value: 500,
        items: [{ item_id: "SKU-1", item_name: "Frame", quantity: 1 }],
      },
    });
    pushEvent({
      event: "add_to_cart",
      ecommerce: {
        currency: "INR", value: 500,
        items: [{ item_id: "SKU-1", quantity: 1 }],
      },
    });
    pushEvent({
      event: "begin_checkout",
      ecommerce: {
        currency: "INR", value: 500,
        items: [{ item_id: "SKU-1", quantity: 1 }],
      },
    });
    const meta = browser.dataLayer.filter((entry) => entry.event === "meta_pixel_event");
    assert.deepEqual(meta.map((entry) => entry.meta_event_name), [
      "PageView", "ViewContent", "AddToCart", "InitiateCheckout",
    ]);
    assert.deepEqual(meta[1].meta_event_params, {
      content_type: "product", content_ids: ["SKU-1"],
      contents: [{ id: "SKU-1", quantity: 1 }], value: 500, currency: "INR",
    });
    assert.ok(meta.every((entry) => entry.meta_page_url === "https://harshhasthkala.com/"));
    assert.doesNotMatch(JSON.stringify(meta), /alice|email|secret-token|fbclid|ads\.example|page_location|referrer/);
  } finally {
    global.window = previousWindow;
    global.document = previousDocument;
  }
});

test("Purchase bridges on a payment return URL with a stable event ID and no PII", () => {
  const { pushEvent, window: browser } = loadBridge("206264725775944");
  const previousWindow = global.window;
  global.window = browser;
  try {
    browser.location.pathname = "/payment/status";
    browser.location.search = "?orderNumber=ORD-1&token=private-token";
    pushEvent({
      event: "purchase",
      ecommerce: {
        event_id: "purchase_ORD-1", transaction_id: "ORD-1",
        currency: "INR", value: 1100,
        items: [{ item_id: "SKU-1", quantity: 2 }],
        customer: { name: "Priya", phone: "9876543210" },
      },
    });
    const meta = browser.dataLayer.filter((entry) => entry.event === "meta_pixel_event");
    assert.equal(meta.length, 1);
    assert.equal(meta[0].meta_event_name, "Purchase");
    assert.equal(meta[0].meta_event_id, "purchase_ORD-1");
    assert.equal(meta[0].meta_page_url, "https://harshhasthkala.com/");
    assert.doesNotMatch(JSON.stringify(meta), /private-token|Priya|9876543210|orderNumber/);
  } finally {
    global.window = previousWindow;
  }
});

test("Server-side push is a no-op", () => {
  const { pushEvent } = loadBridge("123456789", false);
  const previousWindow = global.window;
  delete global.window;
  try {
    assert.doesNotThrow(() => pushEvent({ event: "purchase" }));
  } finally {
    global.window = previousWindow;
  }
});

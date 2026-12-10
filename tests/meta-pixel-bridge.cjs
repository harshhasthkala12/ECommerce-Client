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
  if (browser) global.window = { dataLayer: [] };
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

test("Meta bridge adds one PII-free event per source event", () => {
  const { pushEvent, window: browser } = loadBridge("123456789");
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

test("Meta events are suppressed on URLs that may expose query data or payment tokens", () => {
  const { pushEvent, window: browser } = loadBridge("123456789");
  const previousWindow = global.window;
  global.window = browser;
  try {
    browser.location = { pathname: "/search", search: "?q=alice%40example.com", hash: "" };
    pushEvent({ event: "search", search_term: "alice@example.com" });
    browser.location = { pathname: "/payment/status", search: "", hash: "" };
    pushEvent({ event: "page_view" });
    browser.location = { pathname: "/products/frame", search: "", hash: "" };
    pushEvent({ event: "view_item" });
    assert.deepEqual(
      browser.dataLayer.filter((entry) => entry.event === "meta_pixel_event")
        .map((entry) => entry.meta_event_name),
      ["ViewContent"],
    );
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

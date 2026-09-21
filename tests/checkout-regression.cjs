/* Runs actual TypeScript modules with the installed compiler; no test dependency. */
/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");
const { test } = require("node:test");
const root = path.resolve(__dirname, "..");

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

const image = "data:image/png;base64,aGVsbG8=";
const url =
  "https://firebasestorage.googleapis.com/v0/b/test/o/image?alt=media";
const item = {
  productId: "product-1",
  variantSku: "GIFT",
  quantity: 1,
  product: { name: "Gift", slug: "gift", price: 100 },
  customization: {
    text: "Happy Birthday",
    images: [image],
    spotifyLink: "https://open.spotify.com/track/123",
  },
};
const catalogProduct = {
  _id: "507f1f77bcf86cd799439011",
  productId: item.productId,
  slug: item.product.slug,
  pricing: 100,
  isAvailable: true,
  variants: [
    {
      sku: "GIFT",
      name: "Gift option",
      price: 100,
      attributes: {},
      isActive: true,
      isAvailable: true,
    },
  ],
  customization: { text: true, images: true, spotifyLink: true },
};
const catalogStub = {
  productService: {
    getProductBySlug: async () => ({ data: { data: catalogProduct } }),
  },
};

test("old cart and product customization migrate without losing text/images", () => {
  const load = loader();
  const { normalizeCustomization, readProductCustomization } = load(
    "@/features/products/product-customization.storage",
  );
  assert.deepEqual(normalizeCustomization({ message: "Legacy", image }), {
    text: "Legacy",
    images: [image],
  });
  const values = new Map();
  global.window = {
    localStorage: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
    },
  };
  global.localStorage = window.localStorage;
  values.set(
    "product-customization-gift",
    JSON.stringify({ message: "Legacy", uploadedImage: image }),
  );
  assert.equal(readProductCustomization("gift").images[0], image);
  const { readCartStorage, writeCartStorage } = load(
    "@/features/cart/store/cart-storage",
  );
  writeCartStorage([
    { ...item, customization: { message: "Legacy", image } },
    { ...item, id: undefined, productId: "old", customization: undefined },
  ]);
  const restored = readCartStorage();
  assert.equal(restored.length, 2);
  assert.equal(restored[0].customization.images[0], image);
  assert.deepEqual(restored[1].customization, {});
  writeCartStorage([item]);
  const roundTrip = JSON.parse(JSON.stringify(readCartStorage()[0]));
  assert.ok(roundTrip.id);
  delete roundTrip.id;
  assert.deepEqual(roundTrip, item);
});

test("same variant with different customization keeps independent lines", () => {
  const { cartReducer, addItem, incrementQuantity, getCartItemKey } = loader()(
    "@/features/cart/store/cart-slice",
  );
  let state = cartReducer(undefined, addItem(item));
  state = cartReducer(
    state,
    addItem({
      ...item,
      customization: { text: "Another recipient", images: [image] },
    }),
  );
  state = cartReducer(state, incrementQuantity(getCartItemKey(item)));
  assert.equal(state.items.length, 2);
  assert.equal(state.items[0].quantity, 2);
  assert.equal(state.items[0].customization.text, "Happy Birthday");
  assert.equal(state.items[1].customization.text, "Another recipient");
  assert.equal(state.items[0].customization.images[0], image);
});

test("partial upload failure saves each successful line and retries only the failed line", async () => {
  const attempts = [];
  let fail = true;
  let state;
  const second = {
    ...item,
    customization: { text: "Other", images: [image + "Mg=="] },
  };
  const load = loader({
    "@/services/product": catalogStub,
    "@/lib/firebase/storage": {
      uploadCustomizationImage: async (source, objectPath) => {
        attempts.push({ source, objectPath });
        if (source !== image && fail) throw new Error("Simulated failure");
        return url + "&source=" + (source === image ? 1 : 2);
      },
    },
  });
  const { cartReducer, addItem, replaceCustomizationImage } = load(
    "@/features/cart/store/cart-slice",
  );
  state = cartReducer(undefined, addItem(item));
  state = cartReducer(state, addItem(second));
  const { prepareOrderItems } = load(
    "@/features/checkout/checkout-customization",
  );
  const uploaded = (key, source, uploadedUrl) => {
    state = cartReducer(
      state,
      replaceCustomizationImage({ key, source, url: uploadedUrl }),
    );
  };
  const keys = state.items.map((line) => line.id);
  await assert.rejects(
    prepareOrderItems(state.items, "session", uploaded, () => {}),
    /Simulated failure/,
  );
  assert.equal(attempts.length, 2);
  assert.equal(state.items[0].customization.images[0], url + "&source=1");
  assert.equal(
    state.items[1].customization.images[0],
    second.customization.images[0],
  );
  assert.deepEqual(
    state.items.map((line) => line.id),
    keys,
  );
  assert.notEqual(attempts[0].objectPath, attempts[1].objectPath);
  fail = false;
  const payload = await prepareOrderItems(
    state.items,
    "session",
    uploaded,
    () => {},
  );
  assert.equal(attempts.length, 3);
  assert.deepEqual(Object.keys(payload[0]).sort(), [
    "customization",
    "quantity",
    "variantSku",
  ]);
  assert.deepEqual(Object.keys(payload[0].customization).sort(), [
    "image",
    "spotifyLink",
    "text",
  ]);
  assert.equal(payload[0].customization.text, "Happy Birthday");
  assert.equal(payload[1].customization.text, "Other");
  assert.ok(
    payload.every((line) => line.customization.image.startsWith("https:")),
  );
  await prepareOrderItems(state.items, "session", uploaded, () => {});
  assert.equal(attempts.length, 3);
});

test("order service reuses guest token and passes the UUID header to existing client", async () => {
  let captured;
  const response = {
    order: { orderNumber: "TEST" },
    accessToken: "next-token",
  };
  const load = loader({
    "@/services/api": {
      ENDPOINTS: { ORDERS: "/orders" },
      apiClient: {
        post: async (...args) => {
          captured = args;
          return { data: { data: response } };
        },
      },
    },
  });
  const tokens = load(
    "@/services/order/order-access-token.storage",
  ).orderAccessTokenStorage;
  tokens.set("guest-token");
  const key = crypto.randomUUID();
  const payload = { items: [] };
  assert.deepEqual(
    await load("@/services/order/order.service").orderService.createOrder(
      payload,
      key,
    ),
    response,
  );
  assert.equal(captured[0], "/orders");
  assert.equal(captured[2].headers["Idempotency-Key"], key);
  assert.equal(captured[2].headers["X-Order-Access-Token"], "guest-token");
});

test("permission combinations render only enabled optional fields", () => {
  delete global.window;
  const React = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const load = loader();
  const { CustomizationInputs } = load(
    "@/components/product/Customization/CustomizationInputs",
  );
  const { emptyProductCustomization } = load(
    "@/features/products/product-customization.storage",
  );
  for (let bits = 0; bits < 8; bits++) {
    const enabled = {
      text: !!(bits & 1),
      images: !!(bits & 2),
      spotifyLink: !!(bits & 4),
    };
    const markup = renderToStaticMarkup(
      React.createElement(CustomizationInputs, {
        productId: "test",
        enabled,
        value: emptyProductCustomization,
        onChange() {},
        onReset() {},
        onPreparingChange() {},
      }),
    );
    assert.equal(markup.includes("<textarea"), enabled.text);
    assert.equal(markup.includes('type="file"'), enabled.images);
    assert.equal(markup.includes('type="url"'), enabled.spotifyLink);
    assert.equal(markup.includes('required=""'), false);
  }
});

test("existing API interceptor attaches Firebase Authorization to order requests", async () => {
  global.window = {};
  const load = loader({
    "@/config": { env: { apiUrl: "https://example.test", apiTimeoutMs: 1000 } },
    "@/lib/firebase/auth": {
      getFirebaseIdToken: async () => "firebase-test-token",
    },
  });
  const { apiClient } = load("@/services/api/api");
  let headers;
  apiClient.defaults.adapter = async (config) => {
    headers = config.headers;
    return { data: {}, status: 200, statusText: "OK", headers: {}, config };
  };
  await apiClient.post(
    "/orders",
    {},
    { headers: { "Idempotency-Key": crypto.randomUUID() } },
  );
  assert.equal(headers.get("Authorization"), "Bearer firebase-test-token");
  delete global.window;
});

test("ordinary items submit variant SKU and omit customization", async () => {
  const { prepareOrderItems } = loader({
    "@/services/product": {
      productService: {
        getProductBySlug: async () => ({
          data: { data: { ...catalogProduct, productId: "legacy-product" } },
        }),
      },
    },
  })("@/features/checkout/checkout-customization");
  const ordinary = {
    productId: "legacy-product",
    variantSku: item.variantSku,
    quantity: 2,
    product: { name: "Ordinary gift", slug: "ordinary", price: 100 },
  };
  const payload = await prepareOrderItems(
    [ordinary],
    "session",
    () => assert.fail("No upload expected"),
    () => {},
  );
  assert.deepEqual(payload, [{ variantSku: item.variantSku, quantity: 2 }]);
});

test("SKU checkout resolves the fresh active option despite a stale cached ID and preserves customization", async () => {
  const fresh = {
    ...catalogProduct,
    variants: [
      { ...catalogProduct.variants[0], isActive: false },
      { ...catalogProduct.variants[0] },
    ],
  };
  const load = loader({
    "@/services/product": {
      productService: {
        getProductBySlug: async () => ({ data: { data: fresh } }),
      },
    },
  });
  const line = {
    ...item,
    variantId: "507f1f77bcf86cd799439099", // Obsolete persisted metadata is ignored.
    variantSku: "GIFT",
    customization: {
      text: " John ",
      images: [url],
      spotifyLink: item.customization.spotifyLink,
    },
  };
  const original = JSON.stringify(line);
  let resolution;
  const payload = await load(
    "@/features/checkout/checkout-customization",
  ).prepareOrderItems(
    [line],
    "session",
    () => assert.fail("No reupload"),
    () => {},
    (key, id, variant) => {
      resolution = { key, id, variant };
    },
  );
  assert.deepEqual(payload, [
    {
      variantSku: "GIFT",
      quantity: 1,
      customization: {
        text: " John ",
        image: url,
        spotifyLink: item.customization.spotifyLink,
      },
    },
  ]);
  assert.equal(resolution.variant.sku, payload[0].variantSku);
  assert.equal("variantId" in payload[0], false);
  assert.equal(JSON.stringify(line), original);
});

test("a valid active SKU needs no variant ID and preserves uploaded images", async () => {
  const variant = { ...catalogProduct.variants[0] };
  delete variant._id;
  const fresh = { ...catalogProduct, variants: [variant] };
  const load = loader({
    "@/services/product": {
      productService: {
        getProductBySlug: async () => ({ data: { data: fresh } }),
      },
    },
  });
  const line = { ...item, customization: { text: "John", images: [url] } };
  const original = JSON.stringify(line);
  const payload = await load(
    "@/features/checkout/checkout-customization",
  ).prepareOrderItems(
    [line],
    "session",
    () => assert.fail("No upload"),
    () => {},
    (_key, _id, resolved) => assert.equal("variantId" in resolved, false),
  );
  assert.deepEqual(payload, [
    {
      variantSku: "GIFT",
      quantity: 1,
      customization: { text: "John", image: url },
    },
  ]);
  assert.equal(JSON.stringify(line), original);
});

test("a fresh SKU-resolved checkout sends an actual HTTP POST /orders with the unchanged service and headers", async () => {
  const http = require("node:http");
  const events = require("node:events");
  let received;
  const confirmation = {
    order: { orderNumber: "TEST-SKU" },
    accessToken: "test-only-token",
  };
  const server = http.createServer((request, response) => {
    const chunks = [];
    request.on("data", (chunk) => chunks.push(chunk));
    request.on("end", () => {
      received = {
        method: request.method,
        url: request.url,
        headers: request.headers,
        payload: JSON.parse(Buffer.concat(chunks).toString()),
      };
      response.setHeader("Content-Type", "application/json");
      response.end(JSON.stringify({ success: true, data: confirmation }));
    });
  });
  server.listen(0, "127.0.0.1");
  await events.once(server, "listening");
  try {
    delete global.window;
    const load = loader({
      "@/services/product": catalogStub,
      "@/config": {
        env: {
          apiUrl: "http://127.0.0.1:" + server.address().port,
          apiTimeoutMs: 2000,
        },
      },
      "@/lib/firebase/auth": { getFirebaseIdToken: async () => null },
    });
    const items = await load(
      "@/features/checkout/checkout-customization",
    ).prepareOrderItems(
      [
        {
          ...item,
          variantSku: "GIFT",
          customization: { text: "John", images: [url] },
        },
      ],
      "session",
      () => assert.fail("No reupload"),
      () => {},
    );
    const key = crypto.randomUUID();
    const payload = {
      items,
      customer: { name: "Test Buyer", phone: "+919876543210" },
      shipping: {
        fullName: "Test Buyer",
        phone: "+919876543210",
        addressLine1: "Test address",
        city: "Delhi",
        state: "Delhi",
        postalCode: "110001",
        country: "IN",
      },
      paymentMethod: "cod",
    };
    const result = await load(
      "@/services/order/order.service",
    ).orderService.createOrder(payload, key);
    assert.equal(received.method, "POST");
    assert.equal(received.url, "/orders");
    assert.equal(received.headers["idempotency-key"], key);
    assert.deepEqual(received.payload, payload);
    assert.equal(
      received.payload.items[0].variantSku,
      catalogProduct.variants[0].sku,
    );
    assert.deepEqual(result, confirmation);
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
});

module.exports = { loader };

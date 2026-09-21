/* eslint-disable @typescript-eslint/no-require-imports */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { loader } = require("./checkout-regression.cjs");

const image = "data:image/png;base64,aGVsbG8=";
const spotifyLink = "https://open.spotify.com/track/123";
const variant = (
  sku,
  attributes = {},
  price = 123.45,
  imageUrl = "/images/option.png",
  isActive = true,
) => ({
  _id: require("node:crypto")
    .createHash("sha256")
    .update(sku)
    .digest("hex")
    .slice(0, 24),
  sku,
  name: `Option ${sku}`,
  attributes,
  price,
  imageUrl,
  isActive,
});
const product = (variants = [variant("DEFAULT", {}, 49.95)]) => ({
  _id: "507f1f77bcf86cd799439011",
  productId: "PUBLIC12345",
  name: "Gift",
  slug: "gift",
  pricing: 49.95,
  variants,
  images: [
    { url: "/images/third.png", position: 3 },
    { url: "/images/first.png", position: 1 },
  ],
  customization: { text: true, images: true, spotifyLink: true },
  isAvailable: true,
  tags: [],
  ratings: { average: 4.5 },
  reviewCount: 2,
  category: "Gifts",
  attributes: [],
});
function storage() {
  const values = new Map();
  global.localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
    key: (index) => [...values.keys()][index] ?? null,
    get length() {
      return values.size;
    },
  };
  global.window = { localStorage, dispatchEvent() {} };
  global.CustomEvent = class {
    constructor(type, options) {
      this.type = type;
      this.detail = options.detail;
    }
  };
  return values;
}

test("snapshots resolve catalog SKU, preserve zero price and clone customization/attributes", () => {
  const load = loader(),
    { createCartItem, getCartItemPrice, getCartItemImage } = load(
      "@/features/cart/store/cart-item",
    );
  const v = variant("ZERO", { Size: "8x6" }, 0),
    p = product([v]);
  const draft = {
    selectedVariantId: v._id,
    text: " Hello ",
    images: [image],
    spotifyLink,
  };
  const item = createCartItem(
    p,
    { ...v, price: 999, imageUrl: "/stale.png" },
    draft,
  );
  assert.equal(item.product.price, 0);
  assert.equal(item.selectedVariant.price, 0);
  assert.equal(getCartItemPrice(item), 0);
  assert.equal(getCartItemImage(item), v.imageUrl);
  assert.equal(item.customization.text, " Hello ");
  assert.equal(item.variantId, undefined);
  assert.equal(item.productId, p._id);
  assert.equal(item.variantSku, "ZERO");
  v.attributes.Size = "changed";
  draft.images.push("changed");
  assert.equal(item.selectedVariant.attributes.Size, "8x6");
  assert.deepEqual(item.customization.images, [image]);
  assert.equal(createCartItem(p, variant("UNKNOWN")), null);
  assert.equal(
    createCartItem(
      product([variant("OFF", {}, 100, undefined, false)]),
      variant("OFF"),
    ),
    null,
  );
  assert.equal(createCartItem(p), null);
  assert.equal(
    createCartItem(product([variant("DUP"), variant("DUP")]), variant("DUP")),
    null,
  );
});

test("missing variants and missing explicit variant prices cannot enter the bag", () => {
  const load = loader(),
    { createCartItem } = load("@/features/cart/store/cart-item");
  assert.equal(createCartItem(product([])), null);
  const v = { ...variant("OPTION"), price: undefined, imageUrl: "" };
  const selected = createCartItem(product([v]), v);
  assert.equal(selected, null);
  const { isProductPrice, productCurrency } = load("@/lib/product");
  assert.equal(isProductPrice(12.345), false);
  assert.equal(isProductPrice(-1), false);
  assert.equal(isProductPrice(0), true);
  assert.equal(isProductPrice(123.45), true);
  assert.match(productCurrency.format(123.45), /123\.45/);
});

test("variant identity, quantity operations and rupee totals remain consistent", () => {
  const load = loader(),
    { createCartItem } = load("@/features/cart/store/cart-item");
  const {
    cartReducer,
    addItem,
    getCartItemKey,
    incrementQuantity,
    decrementQuantity,
    removeItem,
    clearCart,
  } = load("@/features/cart/store/cart-slice");
  const a = variant("A", {}, 0.1),
    b = variant("B", {}, 0.2),
    p = product([a, b]);
  let state = cartReducer(undefined, addItem(createCartItem(p, a)));
  state = cartReducer(state, addItem(createCartItem(p, b)));
  state = cartReducer(state, addItem(createCartItem(p, a)));
  assert.equal(state.items.length, 2);
  assert.equal(state.items[0].quantity, 2);
  const key = getCartItemKey(state.items[0]);
  state = cartReducer(state, incrementQuantity(key));
  assert.equal(state.items[0].quantity, 3);
  state = cartReducer(state, decrementQuantity(key));
  assert.equal(state.items[0].quantity, 2);
  const selectors = load("@/features/cart/store/cart-selectors");
  assert.equal(selectors.selectCartSubtotal({ cart: state }), 0.4);
  state = cartReducer(state, removeItem(key));
  assert.equal(state.items[0].variantSku, "B");
  state = cartReducer(state, decrementQuantity(getCartItemKey(state.items[0])));
  assert.equal(state.items.length, 0);
  state = cartReducer(state, addItem(createCartItem(p, a)));
  state = cartReducer(state, clearCart());
  assert.equal(state.items.length, 0);
});

test("storage repairs stale variant fields, old full products and merges latest snapshots safely", () => {
  const values = storage(),
    load = loader(),
    { readCartStorage, CART_STORAGE_KEY, writeCartStorage } = load(
      "@/features/cart/store/cart-storage",
    );
  const old = {
    productId: "P",
    variantSku: "wrong",
    quantity: 2,
    id: "old-random",
    variantId: "old-id",
    product: { name: "Gift", slug: "gift", price: 999, image: "/stale.png" },
    selectedVariant: {
      sku: "A",
      name: "A",
      attributes: { Size: "8x6", invalid: 3 },
      price: 0,
      imageUrl: "/option.png",
    },
    customization: { message: "Legacy", uploadedImage: image },
  };
  values.set(
    CART_STORAGE_KEY,
    JSON.stringify({
      version: 1,
      items: [
        null,
        [],
        3,
        old,
        {
          ...old,
          quantity: 3,
          customization: { text: "Latest", images: [image] },
        },
      ],
    }),
  );
  const items = readCartStorage();
  assert.equal(items.length, 2);
  assert.equal(items[0].quantity, 2);
  assert.equal(items[1].quantity, 3);
  assert.equal(items[0].variantSku, "A");
  assert.equal(items[0].product.price, 0);
  assert.equal(items[0].product.image, "/option.png");
  assert.deepEqual(items[0].selectedVariant.attributes, { Size: "8x6" });
  assert.equal(items[0].customization.text, "Legacy");
  assert.equal(items[1].customization.text, "Latest");
  assert.ok(items[0].id);
  assert.equal(items[0].variantId, undefined);
  writeCartStorage(items);
  assert.equal(JSON.parse(values.get(CART_STORAGE_KEY)).version, 3);
  values.set(
    CART_STORAGE_KEY,
    JSON.stringify([
      { product: product(), quantity: 4, customization: { image } },
    ]),
  );
  assert.equal(readCartStorage()[0].product.image, "/images/first.png");
  assert.equal(readCartStorage()[0].quantity, 4);
  values.set(
    CART_STORAGE_KEY,
    JSON.stringify([
      { ...old, selectedVariant: undefined, variantSku: "OLD-SKU" },
    ]),
  );
  assert.equal(readCartStorage()[0].variantSku, "OLD-SKU");
  for (const malformed of [
    "{",
    "null",
    "true",
    "42",
    "[]",
    '{"version":999,"items":[]}',
  ]) {
    values.set(CART_STORAGE_KEY, malformed);
    assert.deepEqual(readCartStorage(), []);
  }
});

test("draft restore preserves canonical fields, migrates aliases and cleanup preserves remaining products only", () => {
  const values = storage(),
    load = loader(),
    s = load("@/features/products/product-customization.storage");
  const draft = {
    selectedVariantId: variant("A")._id,
    text: "Message",
    images: [image],
    spotifyLink,
  };
  s.writeProductCustomization("P", draft);
  assert.deepEqual(s.readProductCustomization("P"), draft);
  values.set(
    s.productCustomizationKey("old"),
    JSON.stringify({
      message: "Old",
      uploadedImage: image,
      selectedVariantSku: "DELETED",
    }),
  );
  assert.equal(s.readProductCustomization("old").text, "Old");
  assert.equal(s.readProductCustomization("old").selectedVariantSku, "DELETED");
  assert.deepEqual(
    s.normalizeCustomization({
      images: ["blob:expired", "javascript:bad", image, image],
    }).images,
    [image],
  );
  assert.equal(s.isSpotifyLink("https://spotify.com/track/123"), false);
  assert.equal(s.isSpotifyLink(spotifyLink), true);
  values.set("unrelated", "keep");
  s.clearOrphanedProductCustomizations(["P"]);
  assert.equal(values.has(s.productCustomizationKey("old")), false);
  assert.equal(values.has(s.productCustomizationKey("P")), true);
  assert.equal(values.get("unrelated"), "keep");
});

function buttons(element, result = []) {
  if (!element || typeof element !== "object") return result;
  if (Array.isArray(element)) {
    for (const child of element) buttons(child, result);
    return result;
  }
  if (element.type === "button") result.push(element.props);
  buttons(element.props?.children, result);
  return result;
}
test("selector handles two attributes, missing combinations, fallback, no attributes and duplicate SKUs", () => {
  const { VariantSelector } = loader()(
    "@/components/product/VariantSelector/VariantSelector",
  );
  const variants = [
    variant("SR", { Size: "Small", Color: "Red" }),
    variant("LR", { Size: "Large", Color: "Red" }),
    variant("LB", { Size: "Large", Color: "Blue" }),
    variant("OFF", { Size: "XL", Color: "Black" }, 1, "", false),
  ];
  let selected = variants[0];
  const render = () =>
    buttons(
      VariantSelector({
        variants,
        selectedVariant: selected,
        onSelect: (v) => (selected = v),
      }),
    );
  assert.equal(render().find((b) => b.children === "Blue").disabled, true);
  assert.equal(
    render().some((b) => b.children === "XL"),
    false,
  );
  render()
    .find((b) => b.children === "Large")
    .onClick();
  assert.equal(selected.sku, "LR");
  render()
    .find((b) => b.children === "Blue")
    .onClick();
  assert.equal(selected.sku, "LB");
  render()
    .find((b) => b.children === "Small")
    .onClick();
  assert.equal(selected.sku, "SR");
  const noAttributes = buttons(
    VariantSelector({
      variants: [variant("A"), variant("B")],
      selectedVariant: variant("A"),
      onSelect() {},
    }),
  );
  assert.equal(noAttributes.length, 2);
  const ambiguous = buttons(
    VariantSelector({
      variants: [
        variant("D", { Letter: "N" }),
        variant("D", { Letter: "P" }),
        variant("OK", { Letter: "A" }),
      ],
      selectedVariant: variant("OK", { Letter: "A" }),
      onSelect() {},
    }),
  );
  assert.equal(ambiguous.find((b) => b.children === "N").disabled, true);
  assert.equal(ambiguous.find((b) => b.children === "P").disabled, true);
});

test("checkout accepts valid SKUs and blocks unavailable variants before uploads", async () => {
  const p = product([variant("A")]);
  let uploads = 0;
  const load = loader({
    "@/services/product": {
      productService: { getProductBySlug: async () => ({ data: { data: p } }) },
    },
    "@/lib/firebase/storage": {
      uploadCustomizationImage: async () => {
        uploads++;
        return "https://storage.googleapis.com/image";
      },
    },
  });
  const { prepareOrderItems } = load(
    "@/features/checkout/checkout-customization",
  );
  const item = load("@/features/cart/store/cart-item").createCartItem(
    p,
    p.variants[0],
    { text: "Hi", images: [image], spotifyLink },
  );
  const prepared = await prepareOrderItems(
    [item],
    "session",
    () => {},
    () => {},
  );
  assert.equal(prepared[0].variantSku, p.variants[0].sku);
  assert.equal(
    prepared[0].customization.image,
    "https://storage.googleapis.com/image",
  );
  assert.equal(uploads, 1);
  p.variants[0].isActive = false;
  await assert.rejects(
    prepareOrderItems(
      [item],
      "session",
      () => {},
      () => {},
    ),
    /available option/,
  );
});

test("checkout emits the exact deployed variant/customization contract for every permission combination", async () => {
  for (let bits = 0; bits < 8; bits++) {
    const p = product();
    p.customization = {
      text: !!(bits & 1),
      images: !!(bits & 2),
      spotifyLink: !!(bits & 4),
    };
    const load = loader({
      "@/services/product": {
        productService: {
          getProductBySlug: async () => ({ data: { data: p } }),
        },
      },
      "@/lib/firebase/storage": {
        uploadCustomizationImage: async () =>
          "https://storage.googleapis.com/image.png",
      },
    });
    const item = load("@/features/cart/store/cart-item").createCartItem(
      p,
      p.variants[0],
      { text: "Hi", images: [image], spotifyLink },
    );
    const payload = await load(
      "@/features/checkout/checkout-customization",
    ).prepareOrderItems(
      [item],
      "session",
      () => {},
      () => {},
    );
    assert.equal(payload[0].variantSku, p.variants[0].sku);
    assert.equal("productId" in payload[0], false);
    assert.equal("variantId" in payload[0], false);
    assert.equal(
      payload[0].customization?.text !== undefined,
      p.customization.text,
    );
    assert.equal(
      payload[0].customization?.image !== undefined,
      p.customization.images,
    );
    assert.equal(
      payload[0].customization?.spotifyLink !== undefined,
      p.customization.spotifyLink,
    );
  }
});

test("checkout rejects changed prices, removed products and disallowed customization", async () => {
  const p = product(),
    load = loader({
      "@/services/product": {
        productService: {
          getProductBySlug: async () => ({ data: { data: p } }),
        },
      },
    });
  const item = load("@/features/cart/store/cart-item").createCartItem(
    p,
    p.variants[0],
    { text: "Hi", images: [], spotifyLink: "" },
  );
  const prepare = () =>
    load("@/features/checkout/checkout-customization").prepareOrderItems(
      [item],
      "session",
      () => {},
      () => {},
    );
  p.variants[0].price = 99;
  await assert.rejects(prepare(), /price.*changed/);
  p.variants[0].price = 49.95;
  p.customization.text = false;
  await assert.rejects(prepare(), /customization options/);
  p.customization.text = true;
  p.isAvailable = false;
  await assert.rejects(prepare(), /no longer available/);
});

test("order retries survive reload, change keys for changed bodies and fail before POST if storage cannot save", async () => {
  const values = storage(),
    s = loader()("@/services/order/order-submission.storage");
  const payload = {
    items: [{ variantSku: product().variants[0].sku, quantity: 1 }],
    paymentMethod: "cod",
  };
  const key = await s.getOrderSubmissionKey(payload);
  assert.equal(
    await loader()(
      "@/services/order/order-submission.storage",
    ).getOrderSubmissionKey(payload),
    key,
  );
  assert.notEqual(
    await s.getOrderSubmissionKey({ ...payload, paymentMethod: "upi" }),
    key,
  );
  assert.equal(
    values.get(s.ORDER_SUBMISSION_STORAGE_KEY).includes(product()._id),
    false,
  );
  values.set(s.ORDER_SUBMISSION_STORAGE_KEY, "{");
  assert.match(await s.getOrderSubmissionKey(payload), /^[a-f\d-]{36}$/i);
  localStorage.setItem = () => {
    throw new Error("Quota");
  };
  await assert.rejects(
    s.getOrderSubmissionKey({ ...payload, paymentMethod: "card" }),
    s.OrderSubmissionStorageError,
  );
  s.clearOrderSubmission();
  assert.equal(values.has(s.ORDER_SUBMISSION_STORAGE_KEY), false);
});

test("successful checkout removes submitted quantities but preserves new lines and edited snapshots", () => {
  const load = loader(),
    { createCartItem } = load("@/features/cart/store/cart-item"),
    { cartReducer, addItem, completeCheckout } = load(
      "@/features/cart/store/cart-slice",
    );
  const p = product();
  const item = createCartItem(p, p.variants[0]);
  let state = cartReducer(undefined, addItem(item));
  state = cartReducer(state, addItem(item));
  state = cartReducer(
    state,
    addItem({ ...item, id: undefined, productId: "OTHER" }),
  );
  state = cartReducer(state, completeCheckout([item]));
  assert.equal(state.items.length, 2);
  assert.equal(state.items[0].quantity, 1);
  assert.equal(state.items[1].productId, "OTHER");
  state = cartReducer(
    state,
    addItem({ ...item, customization: { text: "New edit" } }),
  );
  state = cartReducer(state, completeCheckout([item]));
  assert.equal(state.items.length, 2);
  assert.equal(
    state.items.find((line) => line.customization.text === "New edit").quantity,
    1,
  );
});

test("all catalog cards share active-variant pricing and sorted product imagery", () => {
  delete global.window;
  const React = require("react"),
    { renderToStaticMarkup } = require("react-dom/server");
  const load = loader({
    "@/features/cart": {
      getDefaultCartVariant: loader()("@/features/cart/store/cart-item")
        .getDefaultCartVariant,
    },
    "next/image": (props) =>
      React.createElement("img", { src: props.src, alt: props.alt }),
    "next/link": ({ children, href }) =>
      React.createElement("a", { href }, children),
    "@/features/wishlist/ProductWishlistButton": {
      ProductWishlistButton: () => null,
    },
  });
  const { ProductCard } = load("@/components/home/ProductShelf/ProductCard");
  const markup = renderToStaticMarkup(
    React.createElement(ProductCard, {
      product: product([
        variant("OFF", {}, 999, "/inactive.png", false),
        variant("ACTIVE", {}, 123.45, "/variant.png"),
      ]),
    }),
  );
  assert.match(markup, /123\.45/);
  assert.equal(markup.includes("999"), false);
  assert.match(markup, /src="\/images\/first\.png"/);
  assert.equal(markup.includes('src="/variant.png"'), false);
  const inactive = renderToStaticMarkup(
    React.createElement(ProductCard, {
      product: product([variant("OFF", {}, 100, undefined, false)]),
    }),
  );
  assert.match(inactive, /Unavailable/);
});

test("scenario 1: one text-customized product becomes one exact OrderItem", async () => {
  const p = product();
  const load = loader({
    "@/services/product": {
      productService: { getProductBySlug: async () => ({ data: { data: p } }) },
    },
  });
  const line = load("@/features/cart/store/cart-item").createCartItem(
    p,
    p.variants[0],
    {
      selectedVariantId: p.variants[0]._id,
      text: " Happy Birthday ",
      images: [],
      spotifyLink: "",
    },
  );
  const result = await load(
    "@/features/checkout/checkout-customization",
  ).prepareOrderItems(
    [line],
    "session",
    () => assert.fail("No upload expected"),
    () => {},
  );
  assert.deepEqual(result, [
    {
      variantSku: p.variants[0].sku,
      quantity: 1,
      customization: { text: " Happy Birthday " },
    },
  ]);
});

test("scenario 2: three products retain three independent customizations", async () => {
  const products = ["one", "two", "three"].map((name, index) => ({
    ...product([variant(name)]),
    _id: "507f1f77bcf86cd79943901" + index,
    slug: name,
    name,
  }));
  const load = loader({
    "@/services/product": {
      productService: {
        getProductBySlug: async (slug) => ({
          data: { data: products.find((p) => p.slug === slug) },
        }),
      },
    },
  });
  const lines = products.map((p, index) =>
    load("@/features/cart/store/cart-item").createCartItem(p, p.variants[0], {
      selectedVariantId: p.variants[0]._id,
      text: "Recipient " + index,
      images: [],
      spotifyLink: "",
    }),
  );
  const result = await load(
    "@/features/checkout/checkout-customization",
  ).prepareOrderItems(
    lines,
    "session",
    () => {},
    () => {},
  );
  assert.equal(result.length, 3);
  assert.deepEqual(
    result.map((item) => item.customization.text),
    ["Recipient 0", "Recipient 1", "Recipient 2"],
  );
  assert.deepEqual(
    result.map((item) => item.variantSku),
    products.map((p) => p.variants[0].sku),
  );
});

test("scenario 3: same XL Black variant for John and Rahul remains two lines across reload and checkout", async () => {
  storage();
  const p = product([variant("XL-BLACK", { Size: "XL", Color: "Black" })]);
  const load = loader({
    "@/services/product": {
      productService: { getProductBySlug: async () => ({ data: { data: p } }) },
    },
  });
  const cart = load("@/features/cart/store/cart-slice");
  let state = cart.cartReducer(undefined, { type: "init" });
  for (const text of ["John", "Rahul"]) {
    state = cart.cartReducer(
      state,
      cart.addItem(
        load("@/features/cart/store/cart-item").createCartItem(
          p,
          p.variants[0],
          {
            selectedVariantId: p.variants[0]._id,
            text,
            images: [],
            spotifyLink: "",
          },
        ),
      ),
    );
  }
  assert.equal(state.items.length, 2);
  assert.notEqual(state.items[0].id, state.items[1].id);
  const saved = load("@/features/cart/store/cart-storage");
  saved.writeCartStorage(state.items);
  const restored = saved.readCartStorage();
  assert.deepEqual(
    restored.map((line) => line.id),
    state.items.map((line) => line.id),
  );
  const result = await load(
    "@/features/checkout/checkout-customization",
  ).prepareOrderItems(
    restored,
    "session",
    () => {},
    () => {},
  );
  assert.deepEqual(
    result.map((line) => line.customization.text),
    ["John", "Rahul"],
  );
  assert.ok(result.every((line) => line.variantSku === p.variants[0].sku));
});

test("scenario 4: variant image belongs to its snapshot and is never sent as customer customization", async () => {
  const p = product([
    variant("IMAGE", {}, 599, "https://example.test/variant.png"),
  ]);
  const load = loader({
    "@/services/product": {
      productService: { getProductBySlug: async () => ({ data: { data: p } }) },
    },
  });
  const line = load("@/features/cart/store/cart-item").createCartItem(
    p,
    p.variants[0],
  );
  assert.equal(line.selectedVariant.imageUrl, p.variants[0].imageUrl);
  assert.equal(
    load("@/features/cart/store/cart-item").getCartItemImage(line),
    p.variants[0].imageUrl,
  );
  const result = await load(
    "@/features/checkout/checkout-customization",
  ).prepareOrderItems(
    [line],
    "session",
    () => {},
    () => {},
  );
  assert.deepEqual(result, [{ variantSku: p.variants[0].sku, quantity: 1 }]);
  // The server owns variantSnapshot.imageUrl; the client must not submit product snapshots.
  const { OrderMapper } = load(
    "../server/src/modules/orders/mappers/order.mapper",
  );
  const response = OrderMapper.toResponse({
    items: [
      {
        variantSnapshot: {
          sku: p.variants[0].sku,
          name: p.variants[0].name,
          price: 599,
          attributes: p.variants[0].attributes,
          imageUrl: p.variants[0].imageUrl,
        },
        quantity: 1,
        subtotal: 599,
      },
    ],
    payment: { method: "cod", status: "pending" },
  });
  assert.equal(
    response.items[0].variantSnapshot.imageUrl,
    p.variants[0].imageUrl,
  );
});

test("scenario 5: uncustomized variants with empty draft fields succeed without uploads", async () => {
  const p = product();
  p.customization = { text: false, images: false, spotifyLink: false };
  const load = loader({
    "@/services/product": {
      productService: { getProductBySlug: async () => ({ data: { data: p } }) },
    },
  });
  const line = load("@/features/cart/store/cart-item").createCartItem(
    p,
    p.variants[0],
  );
  line.customization = { text: "", images: [], spotifyLink: "" };
  const result = await load(
    "@/features/checkout/checkout-customization",
  ).prepareOrderItems(
    [line],
    "session",
    () => assert.fail("No upload"),
    () => {},
  );
  assert.deepEqual(result, [{ variantSku: p.variants[0].sku, quantity: 1 }]);
});

test("scenario 6: success displays server subtotal, shipping, discount and grand total in rupees exactly once", () => {
  delete global.window;
  const React = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const load = loader({
    "next/link": ({ children, href }) =>
      React.createElement("a", { href }, children),
  });
  const pricing = {
    currency: "INR",
    subtotal: 599,
    shippingFee: 40,
    discount: 100,
    grandTotal: 539,
  };
  const serverPricing = load(
    "../server/src/modules/orders/utils/order-pricing.util",
  );
  assert.equal(serverPricing.validateVariantPrice(599), 599);
  assert.deepEqual(
    serverPricing.calculateOrderPricing(
      [{ variantSnapshot: { price: 599 }, quantity: 1 }],
      100,
    ),
    pricing,
  );
  assert.equal(
    pricing.subtotal + pricing.shippingFee - pricing.discount,
    pricing.grandTotal,
  );
  for (const method of ["cod", "partial_cod", "upi"]) {
    const markup = renderToStaticMarkup(
      React.createElement(
        load("@/features/checkout/components/CheckoutSuccess").CheckoutSuccess,
        {
          result: {
            accessToken: "token",
            order: {
              orderNumber: "ORDER-TEST",
              pricing,
              payment: {
                method,
                status: method === "partial_cod" ? "partially_paid" : "pending",
                onlineAmount: method === "cod" ? 0 : 200,
                codAmount: method === "partial_cod" ? 339 : 0,
              },
            },
          },
          close() {},
        },
      ),
    );
    for (const label of [
      "ORDER-TEST",
      "Subtotal",
      "Shipping",
      "Discount",
      "Grand total",
      "Continue shopping",
    ])
      assert.ok(markup.includes(label));
    for (const amount of [599, 40, 100, 539])
      assert.ok(markup.includes("₹" + amount));
    assert.equal(markup.includes("59,900"), false);
    assert.ok(
      markup.includes(
        method === "cod"
          ? "Cash on Delivery"
          : method === "partial_cod"
            ? "Partial COD"
            : "UPI Payment",
      ),
    );
    if (method === "partial_cod") {
      assert.ok(markup.includes("Paid Online"));
      assert.ok(markup.includes("Pay on Delivery"));
      assert.ok(markup.includes("Partially Paid"));
    }
  }
});

test("historical phonepe order summaries render as UPI", () => {
  delete global.window;
  const React = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const load = loader({
    "next/link": ({ children, href }) =>
      React.createElement("a", { href }, children),
  });
  const markup = renderToStaticMarkup(
    React.createElement(
      load("@/features/checkout/components/CheckoutSuccess").CheckoutSuccess,
      {
        result: {
          accessToken: "token",
          order: {
            orderNumber: "ORDER-HISTORICAL",
            pricing: {
              currency: "INR",
              subtotal: 639,
              shippingFee: 0,
              discount: 0,
              grandTotal: 639,
            },
            payment: {
              method: "phonepe",
              status: "paid",
              onlineAmount: 639,
              codAmount: 0,
            },
          },
        },
        close() {},
      },
    ),
  );
  assert.ok(markup.includes("UPI Payment"));
  assert.equal(markup.includes("PhonePe"), false);
});

test("SKU cart lines resolve a fresh snapshot and preserve uploaded HTTPS URLs", async () => {
  const p = product([variant("LEGACY", {}, 100)]);
  const imageUrl = "https://images.example.test/custom.png";
  const load = loader({
    "@/services/product": {
      productService: { getProductBySlug: async () => ({ data: { data: p } }) },
    },
  });
  const cart = load("@/features/cart/store/cart-slice");
  let state = cart.cartReducer(
    undefined,
    cart.addItem({
      productId: p.productId,
      variantSku: "LEGACY",
      quantity: 1,
      product: { name: p.name, slug: p.slug, price: 100 },
      customization: { images: [imageUrl] },
    }),
  );
  const result = await load(
    "@/features/checkout/checkout-customization",
  ).prepareOrderItems(
    state.items,
    "session",
    () => assert.fail("Do not reupload"),
    () => {},
    (key, id, snapshot) => {
      state = cart.cartReducer(
        state,
        cart.resolveCartVariant({ key, id, variant: snapshot }),
      );
    },
  );
  assert.equal(state.items[0].variantSku, p.variants[0].sku);
  assert.equal(state.items[0].variantId, undefined);
  assert.ok(state.items[0].id.includes("::" + p.variants[0].sku + "::"));
  assert.deepEqual(result, [
    {
      variantSku: p.variants[0].sku,
      quantity: 1,
      customization: { image: imageUrl },
    },
  ]);
  const invalid = {
    ...state.items[0],
    variantSku: "REMOVED",
    selectedVariant: undefined,
  };
  await assert.rejects(
    load("@/features/checkout/checkout-customization").prepareOrderItems(
      [invalid],
      "session",
      () => {},
      () => {},
    ),
    /available option/,
  );
  p.variants.push({ ...p.variants[0], _id: "507f1f77bcf86cd799439098" });
  await assert.rejects(
    load("@/features/checkout/checkout-customization").prepareOrderItems(
      [{ ...state.items[0], variantId: undefined, selectedVariant: undefined }],
      "session",
      () => {},
      () => {},
    ),
    /available option/,
  );
});

test("legacy multi-image customization is preserved and rejected before any uploads", async () => {
  const p = product();
  const load = loader({
    "@/services/product": {
      productService: { getProductBySlug: async () => ({ data: { data: p } }) },
    },
  });
  const line = load("@/features/cart/store/cart-item").createCartItem(
    p,
    p.variants[0],
  );
  line.customization = { images: [image, "https://example.test/old.png"] };
  await assert.rejects(
    load("@/features/checkout/checkout-customization").prepareOrderItems(
      [line],
      "session",
      () => assert.fail("No upload"),
      () => {},
    ),
    /one customization image/,
  );
  assert.equal(line.customization.images.length, 2);
});

test("completed upload identity survives storage reload and simultaneous lines never cross-replace images", () => {
  storage();
  const load = loader(),
    p = product();
  const cart = load("@/features/cart/store/cart-slice");
  let state = cart.cartReducer(undefined, { type: "init" });
  for (const text of ["John", "Rahul"]) {
    state = cart.cartReducer(
      state,
      cart.addItem(
        load("@/features/cart/store/cart-item").createCartItem(
          p,
          p.variants[0],
          {
            text,
            images: [image],
            spotifyLink: "",
          },
        ),
      ),
    );
  }
  const key = state.items[0].id;
  state = cart.cartReducer(
    state,
    cart.replaceCustomizationImage({
      key,
      source: image,
      url: "https://example.test/uploaded.png",
    }),
  );
  assert.equal(state.items[1].customization.images[0], image);
  const storageApi = load("@/features/cart/store/cart-storage");
  storageApi.writeCartStorage(state.items);
  const restored = storageApi.readCartStorage();
  assert.equal(restored[0].id, key);
  assert.equal(restored[1].customization.images[0], image);
});

test("identical SKU lines merge without an ID-resolution step", async () => {
  const p = product([variant("COLLISION", {}, 100)]);
  const load = loader({
    "@/services/product": {
      productService: { getProductBySlug: async () => ({ data: { data: p } }) },
    },
  });
  const cart = load("@/features/cart/store/cart-slice");
  const current = load("@/features/cart/store/cart-item").createCartItem(
    p,
    p.variants[0],
    { text: "Same", images: [], spotifyLink: "" },
  );
  let state = cart.cartReducer(undefined, cart.addItem(current));
  state = cart.cartReducer(
    state,
    cart.addItem({
      ...current,
      id: undefined,
      variantId: undefined,
      selectedVariant: undefined,
      variantSku: "COLLISION",
    }),
  );
  await load("@/features/checkout/checkout-customization").prepareOrderItems(
    state.items,
    "session",
    () => {},
    () => {},
    (key, id, snapshot) => {
      state = cart.cartReducer(
        state,
        cart.resolveCartVariant({ key, id, variant: snapshot }),
      );
    },
  );
  assert.equal(state.items.length, 1);
  assert.equal(state.items[0].quantity, 2);
});

test("duplicate active SKUs remain ambiguous regardless of obsolete subdocument IDs", () => {
  const load = loader();
  const a = variant("SHARED");
  const b = { ...a, _id: "507f1f77bcf86cd799439099" };
  const p = product([a, b]);
  assert.equal(
    load("@/lib/product").getSelectableVariants(p.variants).length,
    0,
  );
  const { createCartItem } = load("@/features/cart/store/cart-item");
  assert.equal(createCartItem(p, a), null);
  assert.equal(createCartItem(p, b), null);
});

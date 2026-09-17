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
) => ({ sku, name: `Option ${sku}`, attributes, price, imageUrl, isActive });
const product = (variants = []) => ({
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
    selectedVariantSku: v.sku,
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
  assert.equal(item.customization.text, "Hello");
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

test("no-variant and optional variant fields use sorted primary image and explicit inherited price", () => {
  const load = loader(),
    { createCartItem } = load("@/features/cart/store/cart-item");
  const p = product();
  const item = createCartItem(p);
  assert.equal(item.product.price, 49.95);
  assert.equal(item.product.image, "/images/first.png");
  const v = { ...variant("OPTION"), price: undefined, imageUrl: "" };
  const selected = createCartItem(product([v]), v);
  assert.equal(selected.selectedVariant.price, 49.95);
  assert.equal(selected.product.image, "/images/first.png");
  const { isProductPrice, productCurrency } = load("@/lib/product");
  assert.equal(isProductPrice(12.345), false);
  assert.equal(isProductPrice(-1), false);
  assert.equal(isProductPrice(0), true);
  assert.equal(isProductPrice(123.45), true);
  assert.match(productCurrency.format(123.45), /123\.45/);
});

test("variant identity, quantity operations and integer-paise totals remain consistent", () => {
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
  state = cartReducer(
    state,
    addItem({ ...createCartItem(p, a), customization: { text: "latest" } }),
  );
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
  assert.equal(items.length, 1);
  assert.equal(items[0].quantity, 5);
  assert.equal(items[0].variantSku, "A");
  assert.equal(items[0].product.price, 0);
  assert.equal(items[0].product.image, "/option.png");
  assert.deepEqual(items[0].selectedVariant.attributes, { Size: "8x6" });
  assert.equal(items[0].customization.text, "Latest");
  assert.equal("id" in items[0], false);
  assert.equal("variantId" in items[0], false);
  writeCartStorage(items);
  assert.equal(JSON.parse(values.get(CART_STORAGE_KEY)).version, 2);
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
    selectedVariantSku: "A",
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

test("checkout verifies catalog before uploads and blocks unsupported variant submission", async () => {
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
  await assert.rejects(
    prepareOrderItems(
      [item],
      "session",
      () => {},
      () => {},
    ),
    /cannot safely submit/,
  );
  assert.equal(uploads, 0);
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

test("checkout emits the exact deployed product/customization contract for every permission combination", async () => {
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
      undefined,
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
    assert.equal(payload[0].productId, p._id);
    assert.equal("variantSku" in payload[0], false);
    assert.equal(
      payload[0].customization?.text !== undefined,
      p.customization.text,
    );
    assert.equal(
      payload[0].customization?.images !== undefined,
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
    undefined,
    { text: "Hi", images: [], spotifyLink: "" },
  );
  const prepare = () =>
    load("@/features/checkout/checkout-customization").prepareOrderItems(
      [item],
      "session",
      () => {},
      () => {},
    );
  p.pricing = 99;
  await assert.rejects(prepare(), /price.*changed/);
  p.pricing = 49.95;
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
    items: [{ productId: product()._id, quantity: 1 }],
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
  const item = createCartItem(product());
  let state = cartReducer(undefined, addItem(item));
  state = cartReducer(state, addItem(item));
  state = cartReducer(state, addItem({ ...item, productId: "OTHER" }));
  state = cartReducer(state, completeCheckout([item]));
  assert.equal(state.items.length, 2);
  assert.equal(state.items[0].quantity, 1);
  assert.equal(state.items[1].productId, "OTHER");
  state = cartReducer(
    state,
    addItem({ ...item, customization: { text: "New edit" } }),
  );
  const quantity = state.items[0].quantity;
  state = cartReducer(state, completeCheckout([item]));
  assert.equal(state.items[0].quantity, quantity);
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

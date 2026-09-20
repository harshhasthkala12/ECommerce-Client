/* Browser storage and service contract checks; no live API/database writes. */
/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const { test } = require("node:test");
const { loader } = require("./checkout-regression.cjs");

const quote = {
  pricing: {
    currency: "INR",
    subtotal: 699,
    shippingFee: 40,
    discount: 349,
    grandTotal: 390,
  },
  appliedDiscount: {
    discountId: "DISC-0001",
    title: "TEAMHHK3176",
    discountMode: "FLAT",
    discountType: "PERCENTAGE",
    value: 50,
  },
  discountQuote: crypto.randomUUID() + "." + "A".repeat(43),
};
function storage() {
  const values = new Map();
  global.sessionStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
  return values;
}

test("signed discount state survives reload without altering backend pricing or session identity", () => {
  const values = storage();
  const discountStorage = loader()(
    "@/features/checkout/checkout-discount.storage",
  );
  const session = {
    sessionId: crypto.randomUUID(),
    code: quote.appliedDiscount.title,
    signature: '[["SKU",1]]',
    quote,
  };
  discountStorage.writeCheckoutDiscount(session);
  assert.deepEqual(discountStorage.readCheckoutDiscount(), session);
  assert.deepEqual(
    loader()(
      "@/features/checkout/checkout-discount.storage",
    ).readCheckoutDiscount(),
    session,
  );
  discountStorage.writeCheckoutDiscount({ ...session, code: "", quote: null });
  assert.equal(
    discountStorage.readCheckoutDiscount().sessionId,
    session.sessionId,
  );
  assert.equal(discountStorage.readCheckoutDiscount().quote, null);
  discountStorage.clearCheckoutDiscount();
  assert.equal(values.size, 0);
  delete global.sessionStorage;
});
test("discount cart signature is quantity/SKU based and ignores uploaded URL changes", () => {
  const { discountCartSignature } = loader()(
    "@/features/checkout/checkout-discount.storage",
  );
  const lines = [
    {
      variantSku: "A",
      quantity: 1,
      customization: { image: "data:image/png;base64,aGVsbG8=" },
    },
    { variantSku: "B", quantity: 2 },
  ];
  const signature = discountCartSignature(lines);
  assert.equal(
    discountCartSignature(
      [...lines].reverse().map((line) => ({
        ...line,
        customization: { image: "https://example.com/upload.png" },
      })),
    ),
    signature,
  );
  assert.notEqual(
    discountCartSignature([{ ...lines[0], quantity: 2 }, lines[1]]),
    signature,
  );
  assert.notEqual(
    discountCartSignature([{ ...lines[0], variantSku: "C" }, lines[1]]),
    signature,
  );
  assert.notEqual(
    discountCartSignature([{ variantSku: "A", quantity: 2 }]),
    discountCartSignature([
      { variantSku: "A", quantity: 1 },
      { variantSku: "A", quantity: 1 },
    ]),
  );
});
test("corrupted/unavailable discount storage cannot create an invalid display quote", () => {
  const values = storage();
  const discountStorage = loader()(
    "@/features/checkout/checkout-discount.storage",
  );
  for (const bad of [
    "null",
    "{",
    JSON.stringify({}),
    JSON.stringify({
      sessionId: "id",
      code: quote.appliedDiscount.title,
      signature: "[]",
      quote: { ...quote, pricing: { ...quote.pricing, grandTotal: 59900 } },
    }),
  ]) {
    values.set(discountStorage.CHECKOUT_DISCOUNT_KEY, bad);
    assert.equal(discountStorage.readCheckoutDiscount(), null);
  }
  global.sessionStorage = {
    getItem() {
      throw new Error("Blocked");
    },
    setItem() {
      throw new Error("Blocked");
    },
    removeItem() {
      throw new Error("Blocked");
    },
  };
  assert.equal(discountStorage.readCheckoutDiscount(), null);
  assert.throws(
    () => discountStorage.writeCheckoutDiscount({}),
    /Enable browser storage/,
  );
  assert.doesNotThrow(discountStorage.clearCheckoutDiscount);
  delete global.sessionStorage;
});
test("discount validation calls shared Axios with an exact code and no client discount amount", async () => {
  const calls = [];
  const load = loader({
    "@/services/api": {
      ENDPOINTS: { ORDERS: "/orders" },
      apiClient: {
        post: async (...args) => {
          calls.push(args);
          return { data: { data: quote } };
        },
      },
    },
  });
  const request = {
    discountCode: "TEAMHHK3176",
    checkoutSessionId: crypto.randomUUID(),
    items: [{ variantSku: "HHK-267-001", quantity: 1 }],
  };
  assert.deepEqual(
    await load("@/services/order/order.service").orderService.validateDiscount(
      request,
    ),
    quote,
  );
  assert.deepEqual(calls, [["/orders/validate-discount", request]]);
  assert.equal("discount" in request, false);
});

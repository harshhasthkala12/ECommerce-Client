/* PhonePe checkout orchestration tests. Provider and browser behavior are mocked. */
/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const { test } = require("node:test");

const root = path.resolve(__dirname, "..");
const helperPath = path.join(root, "src/features/checkout/phonepe-checkout.ts");
const displayPath = path.join(root, "src/features/payment/payment-display.ts");
const modalPath = path.join(
  root,
  "src/features/checkout/components/CheckoutModal.tsx",
);

function loadHelper() {
  const displayModule = { exports: {} };
  const displayCode = ts.transpileModule(fs.readFileSync(displayPath, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  }).outputText;
  new Function("require", "module", "exports", displayCode)(
    require,
    displayModule,
    displayModule.exports,
  );
  const loadedModule = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(helperPath, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  }).outputText;
  new Function("require", "module", "exports", code)(
    (name) =>
      name === "@/features/payment/payment-display"
        ? displayModule.exports
        : require(name),
    loadedModule,
    loadedModule.exports,
  );
  return loadedModule.exports;
}

const orderNumber = "ORD-20260919-ABCDEF123456";
const guestToken = "g".repeat(43);
const tokenUrl = "https://phonepe.example/private-checkout-token";
const orderResponse = {
  accessToken: guestToken,
  order: {
    orderNumber,
    payment: {
      method: "upi",
      status: "pending",
      onlineAmount: 639,
      codAmount: 0,
    },
  },
};
const initiation = {
  merchantOrderId: `${orderNumber}-1`,
  amount: 63900,
  currency: "INR",
  expireAt: "2026-09-19T10:15:00.000Z",
  state: "PENDING",
  paymentStatus: "pending",
  tokenUrl,
};

test("UPI recovery contains backend amounts, method, timestamp, and guest token", () => {
  const { createPhonePeRecovery } = loadHelper();
  assert.deepEqual(createPhonePeRecovery(orderResponse, 1789812000000), {
    orderNumber,
    merchantOrderId: null,
    state: null,
    paymentStatus: "pending",
    lastPollTime: null,
    paymentMethod: "upi",
    onlineAmount: 639,
    codAmount: 0,
    timestamp: 1789812000000,
    guestToken,
  });
});

test("Partial COD and historical PhonePe Orders normalize without recalculation", () => {
  const { createPhonePeRecovery } = loadHelper();
  const partial = createPhonePeRecovery({
    ...orderResponse,
    order: {
      ...orderResponse.order,
      payment: {
        method: "partial_cod",
        status: "pending",
        onlineAmount: 600,
        codAmount: 1400,
      },
    },
  });
  assert.equal(partial.paymentMethod, "partial_cod");
  assert.equal(partial.onlineAmount, 600);
  assert.equal(partial.codAmount, 1400);

  const historical = createPhonePeRecovery({
    ...orderResponse,
    order: {
      ...orderResponse.order,
      payment: { ...orderResponse.order.payment, method: "phonepe" },
    },
  });
  assert.equal(historical.paymentMethod, "upi");
});

test("successful initiation persists recovery before the full-page redirect", async () => {
  const { createPhonePeRecovery, handoffPhonePePayment } = loadHelper();
  const events = [];
  const recovery = createPhonePeRecovery(orderResponse, 1789812000000);
  const result = await handoffPhonePePayment(recovery, {
    initiate: async (receivedOrderNumber) => {
      events.push(["initiate", receivedOrderNumber]);
      return initiation;
    },
    persist: (value) => events.push(["persist", value]),
    redirect: (url) => events.push(["redirect", url]),
  });

  assert.deepEqual(
    events.map(([event]) => event),
    ["initiate", "persist", "redirect"],
  );
  assert.equal(events[0][1], orderNumber);
  assert.equal(events[1][1].merchantOrderId, initiation.merchantOrderId);
  assert.equal(events[1][1].guestToken, guestToken);
  assert.equal("tokenUrl" in events[1][1], false);
  assert.equal(events[2][1], tokenUrl);
  assert.deepEqual(result, events[1][1]);
});

test("initiation failure preserves recovery and retry reuses the same Order", async () => {
  const { createPhonePeRecovery, handoffPhonePePayment } = loadHelper();
  let orderCreations = 0;
  let initiationAttempts = 0;
  let stored;
  const redirects = [];
  const createOrder = async () => {
    orderCreations++;
    return orderResponse;
  };
  const created = await createOrder();
  const recovery = createPhonePeRecovery(created, 1789812000000);
  stored = recovery;
  const dependencies = {
    initiate: async (receivedOrderNumber) => {
      initiationAttempts++;
      assert.equal(receivedOrderNumber, orderNumber);
      if (initiationAttempts === 1) throw new Error("Provider unavailable");
      return initiation;
    },
    persist: (value) => {
      stored = value;
    },
    redirect: (url) => redirects.push(url),
  };

  await assert.rejects(
    handoffPhonePePayment(recovery, dependencies),
    /Provider unavailable/,
  );
  assert.equal(stored, recovery);
  assert.equal(redirects.length, 0);

  await handoffPhonePePayment(stored, dependencies);
  assert.equal(orderCreations, 1);
  assert.equal(initiationAttempts, 2);
  assert.equal(stored.orderNumber, orderNumber);
  assert.deepEqual(redirects, [tokenUrl]);
});

test("checkout exposes UPI and Partial COD without a PhonePe customer option", () => {
  const modal = fs.readFileSync(modalPath, "utf8");
  const helper = fs.readFileSync(helperPath, "utf8");
  assert.match(modal, /value="upi"[\s\S]*label="UPI"/);
  assert.doesNotMatch(modal, /value="phonepe"|label="PhonePe"/);
  assert.match(modal, /value="cod"[\s\S]*label="Cash on delivery"/);
  assert.match(
    modal,
    /value="partial_cod"[\s\S]*label="Partial COD \(30% online, 70% on delivery\)"/,
  );
  assert.match(
    modal,
    /Pay 30% now using UPI\. The remaining 70% will be collected\s+on\s+delivery\./,
  );
  assert.match(modal, /Redirecting to UPI\.\.\./);
  assert.match(modal, /Retry Payment/);
  assert.match(modal, />\s*Cancel\s*</);
  assert.match(modal, /if \(!phonePeRecovery \|\| inFlight\.current\) return/);
  assert.match(helper, /window\.location\.href = tokenUrl/);
  assert.doesNotMatch(
    `${modal}\n${helper}`,
    /window\.open|<iframe|createElement\(["']iframe/,
  );
});

test("online payment branch creates one Order and does not commit the cart", () => {
  const modal = fs.readFileSync(modalPath, "utf8");
  assert.equal((modal.match(/orderService\.createOrder\(/g) ?? []).length, 1);
  const branchStart = modal.indexOf(
    "if (isOnlinePaymentMethod(values.paymentMethod))",
  );
  const cartCommit = modal.indexOf("dispatch(completeCheckout(orderedItems))");
  assert.ok(branchStart > -1 && cartCommit > branchStart);
  const phonePeBranch = modal.slice(branchStart, cartCommit);
  assert.doesNotMatch(
    phonePeBranch,
    /completeCheckout|clearCheckoutDraft|discount\.reset/,
  );
  assert.match(phonePeBranch, /startPhonePeHandoff\(recovery\)/);
});

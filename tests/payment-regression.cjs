/* PhonePe frontend unit tests. All API and provider behavior is mocked. */
/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");
const { test } = require("node:test");
const { configureStore } = require("@reduxjs/toolkit");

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

class TestApiError extends Error {
  constructor(message, status, errorCode) {
    const input =
      message && typeof message === "object"
        ? message
        : { message, status, errorCode };
    super(input.message);
    this.status = input.status;
    this.errorCode = input.errorCode ?? input.code;
    this.code = this.errorCode;
  }
}

const orderNumber = "ORD-20260919-ABCDEF123456";
const guestToken = "g".repeat(43);
const recoveryBase = {
  orderNumber,
  merchantOrderId: null,
  state: "CREATED",
  paymentStatus: "pending",
  lastPollTime: null,
  paymentMethod: "upi",
  onlineAmount: 639,
  codAmount: 0,
  timestamp: 1789812000000,
  guestToken,
};
const initiateResponse = {
  merchantOrderId: `${orderNumber}-1`,
  amount: 63900,
  currency: "INR",
  expireAt: "2026-09-19T10:15:00.000Z",
  state: "PENDING",
  paymentStatus: "pending",
  tokenUrl: "https://phonepe.example/private-checkout-token",
};
const completedResponse = {
  merchantOrderId: initiateResponse.merchantOrderId,
  amount: initiateResponse.amount,
  currency: "INR",
  expireAt: initiateResponse.expireAt,
  state: "COMPLETED",
  paymentStatus: "paid",
};

function paymentServiceHarness({ post, get, token = guestToken } = {}) {
  const calls = [];
  const apiClient = {
    post: async (...args) => {
      calls.push({ method: "post", args });
      return post
        ? post(...args)
        : { data: { success: true, timestamp: "now", data: initiateResponse } };
    },
    get: async (...args) => {
      calls.push({ method: "get", args });
      return get
        ? get(...args)
        : {
            data: {
              success: true,
              timestamp: "now",
              data: completedResponse,
            },
          };
    },
  };
  const load = loader({
    "@/services/api": {
      apiClient,
      ApiError: TestApiError,
      ENDPOINTS: {
        PHONEPE_INITIATE: "/payments/phonepe/initiate",
        PHONEPE_STATUS: (value) =>
          `/payments/phonepe/status/${encodeURIComponent(value)}`,
      },
    },
    "@/services/order/order-access-token.storage": {
      orderAccessTokenStorage: { get: () => token },
    },
  });
  return {
    calls,
    service: load("@/services/payment/payment.service"),
  };
}

test("initiate unwraps the response envelope and sends only the guest header", async () => {
  const { calls, service } = paymentServiceHarness();
  assert.deepEqual(
    await service.initiatePhonePePayment(orderNumber),
    initiateResponse,
  );
  assert.equal(calls.length, 1);
  assert.equal(calls[0].method, "post");
  assert.equal(calls[0].args[0], "/payments/phonepe/initiate");
  assert.deepEqual(calls[0].args[1], { orderNumber });
  assert.deepEqual(calls[0].args[2].headers, {
    "X-Order-Access-Token": guestToken,
  });
  assert.equal("Idempotency-Key" in calls[0].args[2].headers, false);
  assert.equal("Authorization" in calls[0].args[2].headers, false);
});

test("initiate preserves a normalized API failure", async () => {
  const expected = new TestApiError(
    "Payment request failed",
    502,
    "PAYMENT_PROVIDER_ERROR",
  );
  const { service } = paymentServiceHarness({
    post: async () => {
      throw expected;
    },
  });
  await assert.rejects(
    service.initiatePhonePePayment(orderNumber),
    (error) => error === expected,
  );
});

test("status unwraps typed data and encodes the order-number path", async () => {
  const { calls, service } = paymentServiceHarness();
  assert.deepEqual(
    await service.getPhonePePaymentStatus(orderNumber),
    completedResponse,
  );
  assert.equal(calls[0].method, "get");
  assert.equal(calls[0].args[0], `/payments/phonepe/status/${orderNumber}`);
  assert.deepEqual(calls[0].args[1].headers, {
    "X-Order-Access-Token": guestToken,
  });
});

test("status preserves a normalized API failure", async () => {
  const expected = new TestApiError(
    "Payment not found",
    404,
    "PAYMENT_NOT_FOUND",
  );
  const { service } = paymentServiceHarness({
    get: async () => {
      throw expected;
    },
  });
  await assert.rejects(
    service.getPhonePePaymentStatus(orderNumber),
    (error) => error === expected,
  );
});

test("payment service fails before transport when the guest token is absent", async () => {
  const { calls, service } = paymentServiceHarness({ token: null });
  await assert.rejects(
    service.initiatePhonePePayment(orderNumber),
    (error) => error.status === 401 && error.errorCode === undefined,
  );
  assert.equal(calls.length, 0);
});

test("top-level backend errorCode is preserved with message and status", () => {
  const { parseApiError } = loader()("@/services/api/errors");
  const parsed = parseApiError({
    isAxiosError: true,
    message: "Request failed with status code 409",
    code: "ERR_BAD_REQUEST",
    response: {
      status: 409,
      data: {
        success: false,
        message: "Order is not payable",
        errorCode: "ORDER_NOT_PAYABLE",
      },
    },
  });
  assert.equal(parsed.message, "Order is not payable");
  assert.equal(parsed.status, 409);
  assert.equal(parsed.errorCode, "ORDER_NOT_PAYABLE");
  assert.equal(parsed.code, "ORDER_NOT_PAYABLE");
});

test("legacy nested and top-level code parsing remains compatible", () => {
  const { ApiError, parseApiError } = loader()("@/services/api/errors");
  const existing = new ApiError({ message: "Existing", code: "EXISTING" });
  assert.equal(parseApiError(existing), existing);
  const nested = parseApiError({
    isAxiosError: true,
    message: "Transport message",
    response: {
      status: 400,
      data: { error: { code: "LEGACY_NESTED", message: "Nested message" } },
    },
  });
  assert.equal(nested.message, "Nested message");
  assert.equal(nested.code, "LEGACY_NESTED");
  assert.equal(nested.errorCode, "LEGACY_NESTED");
  const topLevel = parseApiError({
    isAxiosError: true,
    message: "Transport message",
    response: {
      status: 422,
      data: { message: ["One", "Two"], code: "LEGACY_TOP_LEVEL" },
    },
  });
  assert.equal(topLevel.message, "One, Two");
  assert.equal(topLevel.code, "LEGACY_TOP_LEVEL");
});

function paymentSliceHarness() {
  let initiate = async () => initiateResponse;
  let status = async () => completedResponse;
  const load = loader({
    "@/services/payment/payment.service": {
      initiatePhonePePayment: (...args) => initiate(...args),
      getPhonePePaymentStatus: (...args) => status(...args),
    },
  });
  const payment = load("@/features/payment/store/payment.slice");
  return {
    payment,
    store: configureStore({ reducer: { payment: payment.paymentReducer } }),
    setInitiate: (next) => {
      initiate = next;
    },
    setStatus: (next) => {
      status = next;
    },
  };
}

test("payment Redux initial and loading states are explicit", async () => {
  const harness = paymentSliceHarness();
  assert.deepEqual(harness.store.getState().payment, {
    orderNumber: null,
    merchantOrderId: null,
    state: null,
    paymentStatus: null,
    redirectUrl: null,
    lastPollTime: null,
    paymentMethod: null,
    onlineAmount: null,
    codAmount: null,
    timestamp: null,
    guestToken: null,
    loading: false,
    error: null,
  });
  let release;
  harness.setInitiate(
    () =>
      new Promise((resolve) => {
        release = resolve;
      }),
  );
  const pending = harness.store.dispatch(
    harness.payment.initiatePhonePe(orderNumber),
  );
  assert.equal(harness.store.getState().payment.loading, true);
  assert.equal(harness.store.getState().payment.orderNumber, orderNumber);
  release(initiateResponse);
  await pending;
});

test("payment Redux stores initiate success without persisting the redirect URL", async () => {
  const harness = paymentSliceHarness();
  harness.store.dispatch(harness.payment.preparePhonePePayment(recoveryBase));
  await harness.store.dispatch(harness.payment.initiatePhonePe(orderNumber));
  assert.deepEqual(harness.store.getState().payment, {
    orderNumber,
    merchantOrderId: initiateResponse.merchantOrderId,
    state: "PENDING",
    paymentStatus: "pending",
    redirectUrl: initiateResponse.tokenUrl,
    lastPollTime: null,
    paymentMethod: "upi",
    onlineAmount: recoveryBase.onlineAmount,
    codAmount: recoveryBase.codAmount,
    timestamp: recoveryBase.timestamp,
    guestToken,
    loading: false,
    error: null,
  });
  assert.deepEqual(
    harness.payment.selectPaymentRecovery(harness.store.getState()),
    {
      orderNumber,
      merchantOrderId: initiateResponse.merchantOrderId,
      state: "PENDING",
      paymentStatus: "pending",
      lastPollTime: null,
      paymentMethod: "upi",
      onlineAmount: recoveryBase.onlineAmount,
      codAmount: recoveryBase.codAmount,
      timestamp: recoveryBase.timestamp,
      guestToken,
    },
  );
});

test("payment Redux exposes normalized failure details", async () => {
  const harness = paymentSliceHarness();
  harness.setInitiate(async () => {
    throw new TestApiError(
      "Provider unavailable",
      502,
      "PAYMENT_PROVIDER_ERROR",
    );
  });
  await harness.store.dispatch(harness.payment.initiatePhonePe(orderNumber));
  assert.deepEqual(harness.store.getState().payment.error, {
    message: "Provider unavailable",
    status: 502,
    errorCode: "PAYMENT_PROVIDER_ERROR",
  });
  assert.equal(harness.store.getState().payment.loading, false);
});

test("payment Redux records polling success and drops completed recovery", async () => {
  const harness = paymentSliceHarness();
  await harness.store.dispatch(harness.payment.initiatePhonePe(orderNumber));
  const before = Date.now();
  await harness.store.dispatch(
    harness.payment.fetchPhonePePaymentStatus(orderNumber),
  );
  const state = harness.store.getState().payment;
  assert.equal(state.state, "COMPLETED");
  assert.equal(state.redirectUrl, null);
  assert.ok(state.lastPollTime >= before);
  assert.equal(
    harness.payment.selectPaymentRecovery(harness.store.getState()),
    null,
  );
});

test("payment Redux hydrates only recovery fields and can be cleared", () => {
  const harness = paymentSliceHarness();
  const recovery = {
    ...recoveryBase,
    merchantOrderId: initiateResponse.merchantOrderId,
    state: "FAILED",
    lastPollTime: 123,
  };
  harness.store.dispatch(harness.payment.hydratePayment(recovery));
  assert.deepEqual(harness.store.getState().payment, {
    ...recovery,
    redirectUrl: null,
    loading: false,
    error: null,
  });
  harness.store.dispatch(harness.payment.clearPayment());
  assert.equal(harness.store.getState().payment.orderNumber, null);
});

test("payment recovery storage excludes redirect URLs and removes completed state", () => {
  const values = new Map();
  global.window = {
    localStorage: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: (key) => values.delete(key),
    },
  };
  const storage = loader()("@/features/payment/store/payment-recovery.storage");
  const recovery = {
    ...recoveryBase,
    merchantOrderId: initiateResponse.merchantOrderId,
    state: "PENDING",
  };
  storage.writePaymentRecovery(recovery);
  assert.deepEqual(storage.readPaymentRecovery(), recovery);
  assert.equal(
    values.get(storage.PAYMENT_RECOVERY_STORAGE_KEY).includes("tokenUrl"),
    false,
  );
  storage.writePaymentRecovery({ ...recovery, state: "COMPLETED" });
  assert.equal(values.size, 0);
  assert.equal(storage.readPaymentRecovery(), null);
  delete global.window;
});

test("historical phonepe recovery is read as UPI without inventing amounts", () => {
  const values = new Map();
  global.window = {
    localStorage: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: (key) => values.delete(key),
    },
  };
  const storage = loader()("@/features/payment/store/payment-recovery.storage");
  values.set(
    storage.PAYMENT_RECOVERY_STORAGE_KEY,
    JSON.stringify({
      orderNumber,
      merchantOrderId: initiateResponse.merchantOrderId,
      state: "PENDING",
      lastPollTime: null,
      paymentMethod: "phonepe",
      timestamp: recoveryBase.timestamp,
      guestToken,
    }),
  );
  assert.deepEqual(storage.readPaymentRecovery(), {
    orderNumber,
    merchantOrderId: initiateResponse.merchantOrderId,
    state: "PENDING",
    paymentStatus: null,
    lastPollTime: null,
    paymentMethod: "upi",
    onlineAmount: null,
    codAmount: null,
    timestamp: recoveryBase.timestamp,
    guestToken,
  });
  delete global.window;
});

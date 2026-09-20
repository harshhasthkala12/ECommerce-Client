/* Payment return/recovery tests. All backend and timer behavior is mocked. */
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

const orderNumber = "ORD-20260919-ABCDEF123456";
const guestToken = "g".repeat(43);
const timestamp = 1789812000000;
const recovery = {
  orderNumber,
  merchantOrderId: `${orderNumber}-1`,
  state: "PENDING",
  paymentStatus: "pending",
  lastPollTime: null,
  paymentMethod: "partial_cod",
  onlineAmount: 600,
  codAmount: 1400,
  timestamp,
  guestToken,
};
const response = (state) => ({
  merchantOrderId: recovery.merchantOrderId,
  amount: 63900,
  currency: "INR",
  state,
  paymentStatus: state === "COMPLETED" ? "paid" : "pending",
});
const settle = () => new Promise((resolve) => setImmediate(resolve));

test("status presentation maps attempt states and Partial COD completion", () => {
  const { getPaymentStatusPresentation } = loader()(
    "@/features/payment/payment-status",
  );
  assert.equal(
    getPaymentStatusPresentation("PENDING").message,
    "Waiting for payment confirmation...",
  );
  assert.equal(
    getPaymentStatusPresentation("CREATED").message,
    "Payment is still being processed.",
  );
  assert.equal(
    getPaymentStatusPresentation("COMPLETED").title,
    "Payment confirmed.",
  );
  assert.equal(
    getPaymentStatusPresentation("COMPLETED", "partially_paid").title,
    "30% Paid Successfully",
  );
  assert.equal(
    getPaymentStatusPresentation("COMPLETED", "paid").title,
    "Payment confirmed.",
  );
  assert.equal(
    getPaymentStatusPresentation("COMPLETED", "refunded").title,
    "Payment refunded",
  );
  assert.equal(getPaymentStatusPresentation("FAILED").title, "Payment failed");
  assert.equal(
    getPaymentStatusPresentation("EXPIRED").title,
    "Payment session expired",
  );
});

test("refresh and reopened tabs restore the same durable recovery", () => {
  const values = new Map();
  global.window = {
    localStorage: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: (key) => values.delete(key),
    },
  };
  const storage = loader()("@/features/payment/store/payment-recovery.storage");
  storage.writePaymentRecovery(recovery);
  assert.deepEqual(storage.readPaymentRecovery(), recovery);
  assert.deepEqual(storage.readPaymentRecovery(), recovery);
  delete global.window;
});

test("stored recovery wins over redirect parameters", () => {
  const { resolvePaymentRecovery } = loader()(
    "@/features/payment/payment-status",
  );
  assert.equal(
    resolvePaymentRecovery({
      storedRecovery: recovery,
      urlOrderNumber: "ORD-20260101-000000000000",
      storedGuestToken: "x".repeat(43),
    }),
    recovery,
  );
});

test("safe URL order identity can recover only with the stored guest token", () => {
  const { resolvePaymentRecovery } = loader()(
    "@/features/payment/payment-status",
  );
  assert.deepEqual(
    resolvePaymentRecovery({
      storedRecovery: null,
      urlOrderNumber: orderNumber,
      storedGuestToken: guestToken,
      now: timestamp,
    }),
    {
      orderNumber,
      merchantOrderId: null,
      state: null,
      paymentStatus: null,
      lastPollTime: null,
      paymentMethod: "upi",
      onlineAmount: null,
      codAmount: null,
      timestamp,
      guestToken,
    },
  );
  assert.equal(
    resolvePaymentRecovery({
      storedRecovery: null,
      urlOrderNumber: orderNumber,
      storedGuestToken: null,
    }),
    null,
  );
  assert.equal(
    resolvePaymentRecovery({
      storedRecovery: null,
      urlOrderNumber: "success",
      storedGuestToken: guestToken,
    }),
    null,
  );
});

test("stale and implausibly future recovery timestamps are rejected by policy", () => {
  const { isPaymentRecoveryStale } = loader()(
    "@/features/payment/payment-status",
  );
  assert.equal(isPaymentRecoveryStale(recovery, timestamp + 999, 1000), false);
  assert.equal(isPaymentRecoveryStale(recovery, timestamp + 1001, 1000), true);
  assert.equal(
    isPaymentRecoveryStale(recovery, timestamp - 5 * 60_000 - 1, 1000),
    true,
  );
});

function pollerHarness(states = []) {
  let now = 0;
  let polls = 0;
  let timeouts = 0;
  const statuses = [];
  const errors = [];
  const timers = [];
  const { createPaymentStatusPoller } = loader()(
    "@/features/payment/payment-status.poller",
  );
  const poller = createPaymentStatusPoller({
    intervalMs: 3000,
    timeoutMs: 10_000,
    now: () => now,
    poll: async () => {
      polls++;
      const next = states.shift();
      if (next instanceof Error) throw next;
      return response(next ?? "PENDING");
    },
    onStatus: (value) => statuses.push(value.state),
    onError: (error) => errors.push(error),
    onTimeout: () => timeouts++,
    schedule: (callback, delay) => {
      const timer = { callback, delay, cancelled: false };
      timers.push(timer);
      return timer;
    },
    cancel: (timer) => {
      timer.cancelled = true;
    },
  });
  return {
    poller,
    timers,
    statuses,
    errors,
    get polls() {
      return polls;
    },
    get timeouts() {
      return timeouts;
    },
    setNow: (value) => {
      now = value;
    },
  };
}

test("polling continues for pending/created and stops on completion", async () => {
  const harness = pollerHarness(["PENDING", "CREATED", "COMPLETED"]);
  assert.equal(harness.poller.start(), true);
  assert.equal(harness.poller.start(), false);
  await settle();
  assert.deepEqual(harness.statuses, ["PENDING"]);
  harness.timers.shift().callback();
  await settle();
  assert.deepEqual(harness.statuses, ["PENDING", "CREATED"]);
  harness.timers.shift().callback();
  await settle();
  assert.deepEqual(harness.statuses, ["PENDING", "CREATED", "COMPLETED"]);
  assert.equal(harness.poller.isRunning(), false);
  assert.equal(harness.polls, 3);
});

test("polling stops at its timeout without another backend request", async () => {
  const harness = pollerHarness(["PENDING"]);
  harness.poller.start();
  await settle();
  harness.setNow(10_000);
  harness.timers.shift().callback();
  await settle();
  assert.equal(harness.timeouts, 1);
  assert.equal(harness.polls, 1);
  assert.equal(harness.poller.isRunning(), false);
});

test("unmount cleanup cancels the timer and aborts an active request", async () => {
  let signal;
  const { createPaymentStatusPoller } = loader()(
    "@/features/payment/payment-status.poller",
  );
  const poller = createPaymentStatusPoller({
    intervalMs: 3000,
    timeoutMs: 10_000,
    poll: (requestSignal) => {
      signal = requestSignal;
      return new Promise((_resolve, reject) =>
        requestSignal.addEventListener("abort", () =>
          reject(new Error("aborted")),
        ),
      );
    },
    onStatus: () => assert.fail("No status expected"),
    onError: () => assert.fail("Abort must not surface as an error"),
    onTimeout: () => assert.fail("No timeout expected"),
  });
  poller.start();
  await settle();
  poller.stop();
  await settle();
  assert.equal(signal.aborted, true);
  assert.equal(poller.isRunning(), false);
});

test("retry preserves Order identity/token and starts a fresh attempt window", () => {
  const { createPhonePeRetryRecovery } = loader()(
    "@/features/payment/payment-status",
  );
  const retry = createPhonePeRetryRecovery(recovery, timestamp + 5000);
  assert.equal(retry.orderNumber, recovery.orderNumber);
  assert.equal(retry.guestToken, recovery.guestToken);
  assert.equal(retry.paymentMethod, "partial_cod");
  assert.equal(retry.timestamp, timestamp + 5000);
  assert.equal(retry.merchantOrderId, null);
  assert.equal(retry.state, null);
  assert.equal(retry.paymentStatus, null);
  assert.equal(retry.onlineAmount, 600);
  assert.equal(retry.codAmount, 1400);
});

test("status page trusts no result query, creates no Order, and cleans cart only on completion", () => {
  const component = fs.readFileSync(
    path.join(root, "src/features/payment/components/PaymentStatusPage.tsx"),
    "utf8",
  );
  assert.match(component, /getPhonePePaymentStatus/);
  assert.match(component, /get\(\s*"orderNumber"/);
  assert.doesNotMatch(component, /get\(\s*["'](?:status|success|code)["']/);
  assert.doesNotMatch(component, /createOrder|orderService/);
  const completed = component.indexOf('response.state === "COMPLETED"');
  const clearCart = component.indexOf("dispatch(clearCart())");
  assert.ok(completed > -1 && clearCart > completed);
  assert.match(component, /dispatch\(clearPayment\(\)\)/);
  assert.match(component, /Retry Payment/);
  assert.match(component, /Paid Online/);
  assert.match(component, /Pay on Delivery/);
  assert.match(component, /Verifying your UPI payment/);
});

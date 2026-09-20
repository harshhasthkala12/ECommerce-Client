/* PhonePe interruption, visibility, network, and cleanup resilience tests. */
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
const recovery = {
  orderNumber,
  merchantOrderId: `${orderNumber}-1`,
  state: "PENDING",
  paymentStatus: "pending",
  lastPollTime: null,
  paymentMethod: "upi",
  onlineAmount: 639,
  codAmount: 0,
  timestamp: 1789812000000,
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

function createStorage(values) {
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
}

test("browser restart restores recovery from a fresh module and window", () => {
  const values = new Map();
  global.window = { localStorage: createStorage(values) };
  loader()(
    "@/features/payment/store/payment-recovery.storage",
  ).writePaymentRecovery(recovery);
  delete global.window;

  global.window = { localStorage: createStorage(values) };
  const restored = loader()(
    "@/features/payment/store/payment-recovery.storage",
  ).readPaymentRecovery();
  assert.deepEqual(restored, recovery);
  delete global.window;
});

test("guest-token cleanup is isolated to the abandoned recovery", () => {
  const values = new Map();
  global.window = { localStorage: createStorage(values) };
  const tokens = loader()(
    "@/services/order/order-access-token.storage",
  ).orderAccessTokenStorage;
  tokens.set(guestToken);
  tokens.clear("another-token".repeat(4));
  assert.equal(tokens.get(), guestToken);
  tokens.clear(guestToken);
  assert.equal(tokens.get(), null);
  delete global.window;
});

function resilienceHarness(sequence = ["PENDING"]) {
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
      const next = sequence.shift();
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
    setNow(value) {
      now = value;
    },
    activeTimers() {
      return timers.filter((timer) => !timer.cancelled);
    },
  };
}

test("hidden polling pauses and visible polling resumes without a burst", async () => {
  const harness = resilienceHarness(["PENDING", "PENDING"]);
  harness.poller.start();
  await settle();
  assert.equal(harness.polls, 1);
  const hiddenTimer = harness.activeTimers()[0];
  assert.equal(harness.poller.pause(), true);
  assert.equal(hiddenTimer.cancelled, true);
  assert.equal(harness.poller.isPaused(), true);
  hiddenTimer.callback();
  await settle();
  assert.equal(harness.polls, 1);

  assert.equal(harness.poller.resume(), true);
  assert.equal(harness.poller.resume(), false);
  const visibleTimer = harness.activeTimers()[0];
  assert.equal(visibleTimer.delay, 3000);
  assert.equal(harness.polls, 1);
  visibleTimer.callback();
  await settle();
  assert.equal(harness.polls, 2);
});

test("hidden time consumes the existing timeout budget", async () => {
  const harness = resilienceHarness(["PENDING"]);
  harness.poller.start();
  await settle();
  harness.setNow(2000);
  harness.poller.pause();
  harness.setNow(9000);
  harness.poller.resume();
  const timer = harness.activeTimers()[0];
  assert.equal(timer.delay, 1000);
  harness.setNow(10_000);
  timer.callback();
  await settle();
  assert.equal(harness.timeouts, 1);
  assert.equal(harness.polls, 1);
});

test("pause/resume prevents duplicate timers", async () => {
  const harness = resilienceHarness(["PENDING"]);
  harness.poller.start();
  await settle();
  harness.poller.pause();
  harness.poller.resume();
  harness.poller.resume();
  assert.equal(harness.activeTimers().length, 1);
});

test("offline start waits and reconnect schedules one delayed request", async () => {
  const harness = resilienceHarness(["PENDING"]);
  assert.equal(harness.poller.start(true), true);
  await settle();
  assert.equal(harness.polls, 0);
  assert.equal(harness.poller.resume(), true);
  assert.equal(harness.polls, 0);
  assert.equal(harness.activeTimers().length, 1);
  assert.equal(harness.activeTimers()[0].delay, 3000);
  harness.activeTimers()[0].callback();
  await settle();
  assert.equal(harness.polls, 1);
});

test("temporary backend timeout recovers without becoming terminal", async () => {
  const timeout = Object.assign(new Error("Backend timeout"), {
    code: "ECONNABORTED",
  });
  const harness = resilienceHarness([timeout, "PENDING", "COMPLETED"]);
  harness.poller.start();
  await settle();
  assert.equal(harness.errors.length, 1);
  assert.equal(harness.poller.isRunning(), true);
  harness.activeTimers()[0].callback();
  await settle();
  assert.deepEqual(harness.statuses, ["PENDING"]);
  harness.activeTimers()[0].callback();
  await settle();
  assert.deepEqual(harness.statuses, ["PENDING", "COMPLETED"]);
  assert.equal(harness.poller.isRunning(), false);
});

test("status page wires visibility, offline, and reconnect events", () => {
  const component = fs.readFileSync(
    path.join(root, "src/features/payment/components/PaymentStatusPage.tsx"),
    "utf8",
  );
  assert.match(component, /visibilitychange/);
  assert.match(component, /addEventListener\("offline"/);
  assert.match(component, /addEventListener\("online"/);
  assert.match(component, /poller\.current\?\.pause\(\)/);
  assert.match(component, /poller\.current\?\.resume\(\)/);
  assert.match(component, /document\.hidden \|\| !navigator\.onLine/);
});

test("cleanup policy distinguishes completed, failed, expired, and stale", () => {
  const component = fs.readFileSync(
    path.join(root, "src/features/payment/components/PaymentStatusPage.tsx"),
    "utf8",
  );
  const completedStart = component.indexOf('response.state === "COMPLETED"');
  const failedStart = component.indexOf('response.state === "FAILED"');
  const expiredStart = component.indexOf('response.state === "EXPIRED"');
  const completed = component.slice(completedStart, failedStart);
  const failed = component.slice(failedStart, expiredStart);
  const expired = component.slice(
    expiredStart,
    component.indexOf("else {", expiredStart),
  );
  assert.match(completed, /clearPaymentRecovery/);
  assert.match(completed, /dispatch\(clearCart\(\)\)/);
  assert.match(failed, /writePaymentRecovery/);
  assert.match(expired, /clearAbandonedRecovery/);
  assert.match(component, /clearAbandonedRecovery\(paymentRecovery\)/);
  assert.match(component, /orderAccessTokenStorage\.clear/);
});

test("retry remains same-Order, token-bound, and rapid-click guarded", () => {
  const component = fs.readFileSync(
    path.join(root, "src/features/payment/components/PaymentStatusPage.tsx"),
    "utf8",
  );
  assert.match(component, /retryInFlight\.current/);
  assert.match(component, /createPhonePeRetryRecovery\(current\)/);
  assert.match(
    component,
    /orderAccessTokenStorage\.set\(retryRecovery\.guestToken\)/,
  );
  assert.match(component, /initiatePhonePe\(retryOrderNumber\)/);
  assert.doesNotMatch(component, /createOrder|orderService/);
  assert.match(component, /formatRetryWindow\(recoveryExpiresAt\)/);
});

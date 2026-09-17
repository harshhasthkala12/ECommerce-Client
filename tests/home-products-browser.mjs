// Run against the real frontend and an isolated Chrome debugging session.
// Failure/empty responses are simulated only in the disposable test tab.
import assert from "node:assert/strict";
import nextEnv from "@next/env";

nextEnv.loadEnvConfig(process.cwd());
const origin = process.env.PRODUCT_TEST_ORIGIN ?? "http://localhost:3000";
const debugOrigin = process.env.CHROME_DEBUG_ORIGIN ?? "http://127.0.0.1:9224";
const apiUrl = process.env.NEXT_PUBLIC_API_URL.replace(/\/$/, "");
const endpoints = ["/products/featured", "/products/new-arrivals"];
const liveProducts = await Promise.all(
  endpoints.map(async (path) => {
    const response = await fetch(`${apiUrl}${path}?limit=8`, {
      signal: AbortSignal.timeout(30_000),
    });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.ok(Array.isArray(body.data));
    assert.ok(
      body.data.length > 0,
      `${path} needs live products for this check`,
    );
    return body.data;
  }),
);
const target = await fetch(`${debugOrigin}/json/new?about:blank`, {
  method: "PUT",
}).then((response) => response.json());
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve) =>
  socket.addEventListener("open", resolve, { once: true }),
);
let sequence = 0;
const pending = new Map();
const exceptions = [];
const consoleErrors = [];
const requests = [];
const responses = [];
const paused = [];
let mode = "live";
let recovered = false;
let failedPath = endpoints[0];
const call = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`Chrome command timed out: ${method}`));
    }, 60_000);
    pending.set(id, {
      resolve: (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      reject: (error) => {
        clearTimeout(timer);
        reject(error);
      },
    });
    socket.send(JSON.stringify({ id, method, params }));
  });
const fixture = {
  ...liveProducts[0][0],
  images: [],
  variants: [
    { sku: "BASE-PRICE", name: "Base price", attributes: {}, isActive: true },
  ],
  pricing: 123,
  ratings: { average: 4.5, distribution: {} },
};
async function fulfill(requestId, path) {
  const failed = mode === "error" && path === failedPath && !recovered;
  const products =
    mode === "empty"
      ? []
      : [
          {
            ...fixture,
            name:
              path === endpoints[0]
                ? "Featured test gift"
                : "New arrival test gift",
          },
        ];
  await call("Fetch.fulfillRequest", {
    requestId,
    responseCode: failed ? 500 : 200,
    responseHeaders: [
      { name: "Content-Type", value: "application/json" },
      { name: "Access-Control-Allow-Origin", value: origin },
      { name: "Access-Control-Allow-Credentials", value: "true" },
    ],
    body: Buffer.from(
      JSON.stringify(
        failed
          ? {
              success: false,
              error: { code: "TEST_FAILURE", message: "Test failure" },
            }
          : {
              success: true,
              timestamp: new Date().toISOString(),
              data: products,
            },
      ),
    ).toString("base64"),
  });
}
socket.addEventListener("message", ({ data }) => {
  const message = JSON.parse(data);
  if (message.id) {
    const request = pending.get(message.id);
    if (!request) return;
    pending.delete(message.id);
    if (message.error) request.reject(new Error(message.error.message));
    else request.resolve(message.result);
    return;
  }
  const params = message.params;
  if (message.method === "Runtime.exceptionThrown")
    exceptions.push(params.exceptionDetails);
  if (message.method === "Runtime.consoleAPICalled" && params.type === "error")
    consoleErrors.push(
      params.args.map((arg) => arg.value ?? arg.description ?? "").join(" "),
    );
  if (
    message.method === "Network.requestWillBeSent" &&
    endpoints.includes(new URL(params.request.url).pathname)
  )
    requests.push(params.request.url);
  if (
    message.method === "Network.responseReceived" &&
    endpoints.includes(new URL(params.response.url).pathname)
  )
    responses.push({
      url: params.response.url,
      status: params.response.status,
    });
  if (message.method === "Fetch.requestPaused") {
    const path = new URL(params.request.url).pathname;
    if (mode === "loading") paused.push({ requestId: params.requestId, path });
    else
      void fulfill(params.requestId, path).catch((error) =>
        exceptions.push(error.message),
      );
  }
});
async function evaluate(expression) {
  const result = await call("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (result.exceptionDetails)
    throw new Error(
      result.exceptionDetails.exception?.description ??
        result.exceptionDetails.text,
    );
  return result.result.value;
}
const shelf = (id) =>
  `document.querySelector('section[aria-labelledby="${id}"]')`;
async function until(expression, label) {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (await evaluate(expression)) return;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(
    `Timed out: ${label}; ${await evaluate("document.body?.innerText.slice(-2000)")}`,
  );
}
async function navigate(nextMode) {
  console.log(`Checking homepage ${nextMode} state...`);
  mode = nextMode;
  requests.length = 0;
  responses.length = 0;
  await call("Page.navigate", { url: `${origin}/?shelf-test=${nextMode}` });
}

try {
  await call("Runtime.enable");
  await call("Page.enable");
  await call("Network.enable");
  await navigate("live");
  for (const [index, id] of ["featured-title", "arrivals-title"].entries()) {
    await until(
      `${shelf(id)}?.querySelectorAll('article').length === ${liveProducts[index].length}`,
      `${id} live cards`,
    );
    assert.deepEqual(
      await evaluate(
        `Array.from(${shelf(id)}.querySelectorAll('article h3')).map(e => e.textContent.trim())`,
      ),
      liveProducts[index].map((product) => product.name),
    );
    assert.equal(
      await evaluate(`document.getElementById('${id}')?.tagName`),
      "H2",
    );
    const urls = requests.filter(
      (url) => new URL(url).pathname === endpoints[index],
    );
    assert.equal(urls.length, 1, "shelf and prefetch must share one request");
    assert.equal(urls[0], `${apiUrl}${endpoints[index]}?limit=8`);
    assert.ok(
      responses.some(
        (response) => response.url === urls[0] && response.status === 200,
      ),
    );
  }
  console.log(
    `PASS: real API requests and homepage cards (${liveProducts[0].length} featured, ${liveProducts[1].length} arrivals); shared prefetch; heading IDs`,
  );

  await call("Fetch.enable", {
    patterns: endpoints.map((path) => ({
      urlPattern: `${apiUrl}${path}*`,
      requestStage: "Request",
    })),
  });
  await navigate("loading");
  await until(
    `document.querySelectorAll('section[aria-labelledby="featured-title"] .animate-pulse, section[aria-labelledby="arrivals-title"] .animate-pulse').length > 0`,
    "loading skeletons",
  );
  const pauseDeadline = Date.now() + 60_000;
  while (paused.length < 2 && Date.now() < pauseDeadline)
    await new Promise((resolve) => setTimeout(resolve, 100));
  assert.equal(
    paused.length,
    2,
    "both shelf requests must start while loading",
  );
  for (const id of ["featured-title", "arrivals-title"]) {
    assert.equal(
      await evaluate(`${shelf(id)}.querySelectorAll('article').length`),
      0,
    );
    assert.ok(
      await evaluate(`${shelf(id)}.querySelector('.animate-pulse') !== null`),
    );
  }
  mode = "success";
  for (const request of paused.splice(0))
    await fulfill(request.requestId, request.path);
  for (const id of ["featured-title", "arrivals-title"]) {
    await until(
      `${shelf(id)}?.querySelectorAll('article').length === 1`,
      `${id} delayed cards`,
    );
    assert.ok(
      await evaluate(`${shelf(id)}.textContent.includes('123')`),
      "missing variant price falls back to base pricing",
    );
    assert.ok(
      await evaluate(
        `${shelf(id)}.textContent.includes('Product image coming soon')`,
      ),
    );
    assert.ok(
      await evaluate(
        `${shelf(id)}.querySelector('[aria-label="4.5 out of 5 stars"]') !== null`,
      ),
    );
  }
  assert.equal(
    await evaluate(
      `${shelf("arrivals-title")}.querySelector('article span')?.textContent.trim()`,
    ),
    "New",
  );
  console.log(
    "PASS: loading to success; existing cards render base price, image placeholder, rating, and New label",
  );

  await navigate("empty");
  for (const id of ["featured-title", "arrivals-title"])
    await until(
      `${shelf(id)}?.textContent.includes('No products are available yet.')`,
      `${id} empty state`,
    );
  console.log("PASS: empty arrays show both empty states");

  for (const [index, id] of ["featured-title", "arrivals-title"].entries()) {
    failedPath = endpoints[index];
    recovered = false;
    await navigate("error");
    await until(
      `${shelf(id)}?.querySelector('button')?.textContent.trim() === 'Try again'`,
      `${id} error state`,
    );
    const otherId = index === 0 ? "arrivals-title" : "featured-title";
    await until(
      `${shelf(otherId)}?.querySelectorAll('article').length === 1`,
      "other section remains rendered during error",
    );
    recovered = true;
    await evaluate(`${shelf(id)}.querySelector('button').click()`);
    await until(
      `${shelf(id)}?.querySelectorAll('article').length === 1`,
      `${id} retry recovery`,
    );
  }
  assert.deepEqual(exceptions, []);
  assert.deepEqual(
    consoleErrors.filter(
      (error) => !error.startsWith("[TanStack Query] Query failed:"),
    ),
    [],
  );
  console.log(
    "PASS: error, isolated section failure, retry recovery; no uncaught runtime or hydration errors",
  );
} finally {
  socket.close();
  await fetch(`${debugOrigin}/json/close/${target.id}`);
}

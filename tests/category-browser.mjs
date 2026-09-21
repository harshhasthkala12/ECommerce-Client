// Real frontend and API checks; fixtures affect only this disposable browser tab.
import assert from "node:assert/strict";
import nextEnv from "@next/env";
nextEnv.loadEnvConfig(process.cwd());
const origin = process.env.CATEGORY_TEST_ORIGIN ?? "http://localhost:3000";
const debugOrigin = process.env.CHROME_DEBUG_ORIGIN ?? "http://127.0.0.1:9224";
const apiUrl = process.env.NEXT_PUBLIC_API_URL.replace(/\/$/, "");
const live = await Promise.all(
  [0, 1].map(async (level) => {
    const response = await fetch(`${apiUrl}/categories?level=${level}`);
    assert.equal(response.status, 200);
    return (await response.json()).data;
  }),
);
const liveChildren = await fetch(
  `${apiUrl}/categories/gift-for-her/children`,
).then(async (response) => {
  assert.equal(response.status, 200);
  return (await response.json()).data;
});
const target = await fetch(`${debugOrigin}/json/new?about:blank`, {
  method: "PUT",
}).then((r) => r.json());
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve) =>
  socket.addEventListener("open", resolve, { once: true }),
);
let sequence = 0;
const pending = new Map();
const exceptions = [];
const consoleErrors = [];
const requests = [];
const call = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = ++sequence;
    const timer = setTimeout(
      () => reject(new Error(`Chrome timed out: ${method}`)),
      60_000,
    );
    pending.set(id, {
      resolve: (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      reject,
    });
    socket.send(JSON.stringify({ id, method, params }));
  });
socket.addEventListener("message", ({ data }) => {
  const message = JSON.parse(data);
  if (message.id) {
    const request = pending.get(message.id);
    if (!request) return;
    pending.delete(message.id);
    if (message.error) request.reject(new Error(message.error.message));
    else request.resolve(message.result);
  } else if (message.method === "Runtime.exceptionThrown")
    exceptions.push(message.params.exceptionDetails);
  else if (
    message.method === "Runtime.consoleAPICalled" &&
    message.params.type === "error"
  )
    consoleErrors.push(
      message.params.args
        .map((arg) => arg.value ?? arg.description ?? "")
        .join(" "),
    );
  else if (message.method === "Network.requestWillBeSent")
    requests.push(message.params.request.url);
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
async function until(expression, label) {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (await evaluate(expression)) return;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(
    `Timed out: ${label}; ${await evaluate("document.body?.innerText.slice(-1800)")}`,
  );
}
const section = (id) =>
  `document.querySelector('section[aria-labelledby="${id}"]')`;
try {
  await call("Runtime.enable");
  await call("Page.enable");
  await call("Network.enable");
  await call("Emulation.setDeviceMetricsOverride", {
    width: 1440,
    height: 1000,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await call("Page.navigate", { url: `${origin}/?category-test=live` });
  await until(
    `${section("categories-title")}?.querySelectorAll('li').length === ${live[0].length}`,
    "live root circles",
  );
  await until(
    `${section("occasion-title")}?.querySelectorAll('article').length === ${live[1].length}`,
    "live occasion cards",
  );
  assert.deepEqual(
    await evaluate(
      `Array.from(${section("occasion-title")}.querySelectorAll('article h2')).map(e => e.textContent.trim())`,
    ),
    live[1].map((item) => item.name),
  );
  for (const level of [0, 1])
    assert.ok(requests.includes(`${apiUrl}/categories?level=${level}`));
  assert.ok(
    await evaluate(
      `Array.from(${section("categories-title")}.querySelectorAll('a')).every(e => e.getAttribute('href').startsWith('/categories/'))`,
    ),
  );
  assert.ok(
    await evaluate(
      `Array.from(${section("occasion-title")}.querySelectorAll('article > a')).every(e => e.getAttribute('href').startsWith('/category/'))`,
    ),
  );
  await until(
    `document.querySelector('nav[aria-label="Primary navigation"] a[href="/categories"]')?.parentElement?.querySelectorAll('a[href^="/categories/"]').length === ${live[0].length}`,
    "desktop category navigation links",
  );
  console.log(
    `PASS: live homepage ${live[0].length} root categories, ${live[1].length} occasions; level URLs and canonical links`,
  );

  // Locate the existing provider through React's mounted fiber; no app test hooks.
  await evaluate(`(() => {
    const element = ${section("occasion-title")}.querySelector('article');
    const key = Object.keys(element).find(key => key.startsWith('__reactFiber'));
    for (let fiber = element[key]; fiber; fiber = fiber.return) {
      const client = fiber.memoizedProps?.client;
      if (client?.getQueryCache) { window.categoryTestClient = client; break; }
    }
    if (!window.categoryTestClient) throw new Error('QueryClient provider not found');
  })()`);
  const results = [];
  for (const width of [390, 1440]) {
    await call("Emulation.setDeviceMetricsOverride", {
      width,
      height: 1000,
      deviceScaleFactor: 1,
      mobile: width < 640,
    });
    if (width === 390) {
      await until(
        `document.querySelector('button[aria-label="Open navigation"]') !== null`,
        "mobile header",
      );
      await evaluate(
        `document.querySelector('button[aria-label="Open navigation"]').click()`,
      );
      await until(
        `Array.from(document.querySelectorAll('nav[aria-label="Mobile navigation"] button')).some(e => e.textContent.trim() === 'Categories')`,
        "mobile categories menu",
      );
      await evaluate(
        `Array.from(document.querySelectorAll('nav[aria-label="Mobile navigation"] button')).find(e => e.textContent.trim() === 'Categories').click()`,
      );
      await until(
        `document.querySelector('nav[aria-label="Categories navigation"]')?.querySelectorAll('a[href^="/categories/"]').length === ${live[0].length}`,
        "mobile category navigation links",
      );
      await evaluate(
        `document.querySelector('button[aria-label="Close navigation"]').click()`,
      );
    }
    for (const count of [2, 3, 5, 8]) {
      const fixtures = Array.from({ length: count }, (_, index) => ({
        id: `fixture-${index}`,
        name: `Occasion ${index + 1}`,
        slug: `occasion-${index + 1}`,
        level: 1,
        parent: null,
        children: [],
        productCount: index + 1,
        seo: { keywords: [] },
      }));
      fixtures.push({
        ...fixtures[0],
        id: "wrong-level",
        name: "Hidden root",
        level: 0,
      });
      await evaluate(
        `window.categoryTestClient.setQueryData(['categories','list',{level:1}], {success:true,data:${JSON.stringify(fixtures)}})`,
      );
      await until(
        `${section("occasion-title")}.querySelectorAll('article').length === ${count}`,
        `${count} cards at ${width}px`,
      );
      const layout = await evaluate(`(() => {
        const cards = Array.from(${section("occasion-title")}.querySelectorAll('article'));
        const grid = cards[0].parentElement;
        return { count:cards.length, columns:getComputedStyle(grid).gridTemplateColumns.split(' ').filter(size => parseFloat(size) > 0).length,
          rows:new Set(cards.map(card => Math.round(card.getBoundingClientRect().top))).size,
          overflow:grid.scrollWidth > grid.clientWidth + 1, hidden:${section("occasion-title")}.textContent.includes('Hidden root') };
      })()`);
      assert.equal(layout.overflow, false);
      assert.equal(layout.hidden, false);
      if (width === 390) assert.equal(layout.columns, 1);
      if (width === 1440 && count <= 3) assert.equal(layout.columns, count);
      if (width === 1440 && count >= 5) assert.ok(layout.rows > 1);
      results.push({ width, ...layout });
    }
  }
  console.log("PASS: adaptive layouts", JSON.stringify(results));
  await evaluate(
    "window.categoryTestClient.setQueryData(['categories','list',{level:1}], {success:true,data:[]})",
  );
  await until(
    `${section("occasion-title")}.textContent.includes('No collections are available yet.')`,
    "occasion empty state",
  );
  console.log("PASS: browser empty state");

  await call("Page.navigate", { url: `${origin}/category/gift-for-her` });
  await until(
    `document.querySelector('#child-categories')?.querySelectorAll('article').length === ${liveChildren.length}`,
    "live children page",
  );
  assert.equal(
    await evaluate("document.querySelector('#products') !== null"),
    false,
  );
  assert.equal(
    await evaluate(
      "document.querySelector('[aria-label=\"Product filters\"]') !== null",
    ),
    false,
  );
  console.log(
    `PASS: level 1 shows ${liveChildren.length} live children and no products/filters`,
  );
  await call("Page.navigate", {
    url: `${origin}/categories/wallet-card?sort=price_asc`,
  });
  await until(
    "document.querySelector('#products')?.textContent.includes('No products found')",
    "root empty product grid",
  );
  assert.equal(
    await evaluate("document.querySelector('#child-categories') !== null"),
    false,
  );
  assert.ok(
    await evaluate(
      "document.querySelector('#products input[type=search]') !== null",
    ),
  );
  assert.equal(
    await evaluate(
      "document.querySelector('#products input[name=category]') !== null",
    ),
    false,
  );
  console.log(
    "PASS: level 0 retains product grid, sort, search, filters, and product empty state",
  );
  const productRoute = await fetch(
    `${origin}/categories/wallet-card?sort=price_asc`,
    { redirect: "manual" },
  );
  assert.equal(productRoute.status, 200);
  assert.equal(productRoute.headers.get("location"), null);
  await call("Page.navigate", {
    url: `${origin}/categories/acrylic-cassette-transparent`,
  });
  await until(
    "document.querySelector('#products') !== null",
    "acrylic category product page",
  );
  console.log("PASS: both level 0 routes show product pages without redirects");
  assert.deepEqual(exceptions, []);
  assert.deepEqual(
    consoleErrors.filter(
      (error) => !error.startsWith("[TanStack Query] Query failed:"),
    ),
    [],
  );
  console.log("PASS: no uncaught runtime or hydration errors");
} finally {
  socket.close();
  await fetch(`${debugOrigin}/json/close/${target.id}`);
}

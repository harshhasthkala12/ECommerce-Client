import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import nextEnv from "@next/env";

nextEnv.loadEnvConfig(process.cwd());

const origin = process.env.BLOG_TEST_ORIGIN ?? "http://localhost:3100";
const debugOrigin = process.env.CHROME_DEBUG_ORIGIN ?? "http://127.0.0.1:9225";
const apiUrl = process.env.NEXT_PUBLIC_API_URL.replace(/\/$/, "");
const screenshotDirectory = path.join(os.tmpdir(), "hhk-blog-cdp-validation");

const listingResponse = await fetch(`${apiUrl}/blogs?page=1&limit=12`);
assert.equal(listingResponse.status, 200);
const listing = (await listingResponse.json()).data;
assert.ok(
  listing.blogs.length > 0,
  "A published Blog is needed for this check",
);

const blog = listing.blogs[0];
const detailResponse = await fetch(`${apiUrl}/blogs/${blog.slug}`);
assert.equal(detailResponse.status, 200);
const detail = (await detailResponse.json()).data;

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
  } else if (message.method === "Runtime.exceptionThrown") {
    exceptions.push(message.params.exceptionDetails);
  } else if (
    message.method === "Runtime.consoleAPICalled" &&
    message.params.type === "error"
  ) {
    consoleErrors.push(
      message.params.args
        .map((argument) => argument.value ?? argument.description ?? "")
        .join(" "),
    );
  }
});

async function evaluate(expression) {
  const result = await call("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (result.exceptionDetails) {
    throw new Error(
      result.exceptionDetails.exception?.description ??
        result.exceptionDetails.text,
    );
  }
  return result.result.value;
}

async function until(expression, label) {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (await evaluate(expression)) return;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(
    `Timed out: ${label}; ${await evaluate("document.body?.innerText.slice(0, 1000)")}`,
  );
}

async function screenshot(name) {
  const result = await call("Page.captureScreenshot", {
    format: "png",
    captureBeyondViewport: false,
  });
  fs.mkdirSync(screenshotDirectory, { recursive: true });
  const output = path.join(screenshotDirectory, name);
  fs.writeFileSync(output, Buffer.from(result.data, "base64"));
  return output;
}

try {
  await call("Runtime.enable");
  await call("Page.enable");

  await call("Emulation.setDeviceMetricsOverride", {
    width: 1440,
    height: 1000,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await call("Page.navigate", { url: `${origin}/blog` });
  await until(
    `document.querySelector('h1')?.textContent.trim() === 'Our Blog'`,
    "Blog listing",
  );
  assert.equal(
    await evaluate("document.querySelectorAll('main article').length"),
    listing.blogs.length,
  );
  await until(
    `Array.from(document.querySelectorAll('main article img')).every((image) => image.complete && image.naturalWidth > 0)`,
    "Blog listing images",
  );
  await evaluate("window.scrollTo(0, 0)");
  const listingDesktop = await screenshot("blog-list-desktop.png");

  await call("Emulation.setDeviceMetricsOverride", {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  assert.equal(await evaluate("window.innerWidth"), 390);
  assert.equal(
    await evaluate(
      "document.documentElement.scrollWidth <= document.documentElement.clientWidth",
    ),
    true,
  );
  assert.equal(
    await evaluate(`(() => {
      const cards = [...document.querySelectorAll('main article')];
      return cards.length < 2 || cards[1].getBoundingClientRect().top > cards[0].getBoundingClientRect().bottom;
    })()`),
    true,
  );
  const listingMobile = await screenshot("blog-list-mobile.png");

  await call("Emulation.setDeviceMetricsOverride", {
    width: 1440,
    height: 1000,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await call("Page.navigate", { url: `${origin}/blog/${blog.slug}` });
  await until(
    `document.querySelector('h1')?.textContent.trim() === ${JSON.stringify(detail.title)}`,
    "Blog detail",
  );
  await until(
    `Array.from(document.querySelectorAll('article img')).every((image) => image.complete && image.naturalWidth > 0)`,
    "Blog detail images",
  );
  assert.equal(
    await evaluate(
      `document.querySelector('script[type="application/ld+json"]')?.textContent.includes('BlogPosting')`,
    ),
    true,
  );
  assert.equal(
    await evaluate("document.querySelectorAll('#comments form input').length"),
    2,
  );
  assert.equal(
    await evaluate(
      "document.querySelectorAll('#comments form textarea').length",
    ),
    1,
  );
  for (const comment of detail.comments) {
    assert.equal(
      await evaluate(
        `!document.documentElement.innerHTML.includes(${JSON.stringify(comment.number)})`,
      ),
      true,
    );
  }
  await evaluate("window.scrollTo(0, 0)");
  const detailDesktop = await screenshot("blog-detail-desktop.png");

  await call("Emulation.setDeviceMetricsOverride", {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  assert.equal(await evaluate("window.innerWidth"), 390);
  assert.equal(
    await evaluate(
      "document.documentElement.scrollWidth <= document.documentElement.clientWidth",
    ),
    true,
  );
  assert.equal(
    await evaluate(
      `Array.from(document.querySelectorAll('article img')).every((image) => image.getBoundingClientRect().right <= window.innerWidth)`,
    ),
    true,
  );
  const detailMobile = await screenshot("blog-detail-mobile.png");

  assert.deepEqual(exceptions, []);
  assert.deepEqual(consoleErrors, []);
  console.log(
    `PASS: Blog desktop/mobile listing and detail; screenshots: ${[
      listingDesktop,
      listingMobile,
      detailDesktop,
      detailMobile,
    ].join(", ")}`,
  );
} finally {
  socket.close();
  await fetch(`${debugOrigin}/json/close/${target.id}`);
}

// Run against a production server and an isolated Chrome debugging session.
import assert from "node:assert/strict";

const origin = process.env.ANALYTICS_TEST_ORIGIN ?? "http://127.0.0.1:3100";
const debugOrigin = process.env.CHROME_DEBUG_ORIGIN ?? "http://127.0.0.1:9226";
const target = await fetch(`${debugOrigin}/json/new?about:blank`, {
  method: "PUT",
}).then((response) => response.json());
const socket = new WebSocket(target.webSocketDebuggerUrl);

await new Promise((resolve) =>
  socket.addEventListener("open", resolve, { once: true }),
);

let sequence = 0;
const pending = new Map();
const requests = [];
const browserErrors = [];
const call = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`Chrome command timed out: ${method}`));
    }, 30_000);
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
  if (message.id && pending.has(message.id)) {
    const operation = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) operation.reject(new Error(message.error.message));
    else operation.resolve(message.result);
    return;
  }
  if (message.method === "Network.requestWillBeSent")
    requests.push(message.params.request.url);
  if (message.method === "Runtime.exceptionThrown")
    browserErrors.push(message.params.exceptionDetails.text);
  if (
    message.method === "Runtime.consoleAPICalled" &&
    message.params.type === "error"
  )
    browserErrors.push(
      message.params.args.map((argument) => argument.value ?? "").join(" "),
    );
});

const loaded = () =>
  new Promise((resolve) => {
    const listener = (event) => {
      const message = JSON.parse(event.data);
      if (message.method !== "Page.loadEventFired") return;
      socket.removeEventListener("message", listener);
      resolve();
    };
    socket.addEventListener("message", listener);
  });
const delay = (milliseconds) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));
const evaluate = async (expression) => {
  const result = await call("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (result.exceptionDetails)
    throw new Error(
      result.exceptionDetails.text ?? "Browser evaluation failed",
    );
  return result.result.value;
};

try {
  await Promise.all([
    call("Page.enable"),
    call("Runtime.enable"),
    call("Network.enable"),
  ]);

  const homeLoaded = loaded();
  await call("Page.navigate", { url: origin });
  await homeLoaded;
  await delay(2_000);

  const initialPageViews = await evaluate(`
    (window.dataLayer || []).filter((entry) => entry?.event === "page_view")
  `);
  assert.equal(initialPageViews.length, 1, "initial page_view must fire once");
  assert.equal(initialPageViews[0].page_path, "/");

  const clicked = await evaluate(`(() => {
    const link = document.querySelector('a[href="/about"]');
    if (!link) return false;
    link.click();
    return true;
  })()`);
  assert.equal(clicked, true, "an App Router link to /about must exist");

  for (let attempt = 0; attempt < 40; attempt += 1) {
    if ((await evaluate("window.location.pathname")) === "/about") break;
    await delay(100);
  }
  await delay(1_000);

  const finalPageViews = await evaluate(`
    (window.dataLayer || []).filter((entry) => entry?.event === "page_view")
  `);
  assert.deepEqual(
    finalPageViews.map((event) => event.page_path),
    ["/", "/about"],
    "SPA navigation must add exactly one page_view",
  );

  const gtmRequests = requests.filter((url) =>
    url.startsWith("https://www.googletagmanager.com/gtm.js"),
  );
  assert.equal(gtmRequests.length, 1, "GTM must load exactly once");

  const hydrationErrors = browserErrors.filter((message) =>
    /hydration|did not match|server rendered html/i.test(message),
  );
  assert.deepEqual(hydrationErrors, [], "no hydration warning is allowed");

  console.log(
    JSON.stringify({
      gtmRequests: gtmRequests.length,
      pageViews: finalPageViews.map((event) => event.page_path),
      hydrationErrors,
    }),
  );
} finally {
  await call("Page.close").catch(() => undefined);
  socket.close();
}

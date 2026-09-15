// Uses the existing dev frontend/backend and an isolated Chrome debugging session.
// Auth and browser share APIs are simulated only inside the disposable test tab.
import assert from "node:assert/strict";
import fs from "node:fs/promises";

const origin = process.env.PRODUCT_TEST_ORIGIN ?? "http://localhost:3000";
const debugOrigin = process.env.CHROME_DEBUG_ORIGIN ?? "http://127.0.0.1:9224";
const reviews = JSON.parse(
  await fs.readFile(
    new URL("../public/data/reviews/reviews.json", import.meta.url),
    "utf8",
  ),
).reviews;
const target = await fetch(`${debugOrigin}/json/new?about:blank`, {
  method: "PUT",
}).then((r) => r.json());
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve) =>
  socket.addEventListener("open", resolve, { once: true }),
);
let sequence = 0;
const pending = new Map();
const errors = [];
socket.addEventListener("message", ({ data }) => {
  const message = JSON.parse(data);
  if (message.id) {
    const request = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) request.reject(new Error(message.error.message));
    else request.resolve(message.result);
  } else if (message.method === "Runtime.exceptionThrown") {
    errors.push(message.params.exceptionDetails.text);
  }
});
const call = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = ++sequence;
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
const evaluate = async (expression) => {
  const result = await call("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
    userGesture: true,
  });
  if (result.exceptionDetails)
    throw new Error(
      result.exceptionDetails.exception?.description ??
        result.exceptionDetails.text,
    );
  return result.result.value;
};
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(expression, label) {
  for (let i = 0; i < 150; i++) {
    if (await evaluate(expression)) return;
    await sleep(200);
  }
  throw new Error(
    `Timed out: ${label}; ${await evaluate(`JSON.stringify({url:location.href,ready:document.readyState,title:document.title,store:!!window.__testStore,auth:window.__testStore?.getState().auth,buttons:document.querySelectorAll('button').length,text:document.body?.innerText.slice(-1200)})`)}`,
  );
}
const wishlist = `document.querySelector('button[aria-label^="Save "][aria-label$="to wishlist"]')`;
const share = `document.querySelector('button[aria-label^="Share "]')`;
const loginToast = `document.querySelector('[data-rht-toaster] [role="status"]')`;
const clickShare = () => evaluate(`${share}.click()`);
async function resize(width, mobile) {
  await call("Emulation.setDeviceMetricsOverride", {
    width,
    height: 900,
    deviceScaleFactor: 1,
    mobile,
  });
  await call("Emulation.setTouchEmulationEnabled", { enabled: mobile });
}
async function checkGuestToast() {
  await evaluate(
    `${wishlist}.scrollIntoView({block:'center'}); for(let i=0;i<6;i++) ${wishlist}.click()`,
  );
  await until(
    `${loginToast}?.textContent.includes('Please log in first')`,
    "guest toast",
  );
  assert.equal(
    await evaluate(
      `document.querySelectorAll('[data-rht-toaster] [role="status"]').length`,
    ),
    1,
  );
  assert.deepEqual(
    await evaluate(`window.__testStore.getState().wishlist.productIds`),
    [],
  );
  await sleep(400);
  const box = await evaluate(
    `(() => { const e=${loginToast}; const r=e.getBoundingClientRect(); const s=getComputedStyle(e); return {x:r.x,y:r.y,width:r.width,viewport:document.documentElement.clientWidth,blur:s.backdropFilter,background:s.backgroundColor,animation:s.animationName,live:e.getAttribute('aria-live')}; })()`,
  );
  const toastScreenshot = await call("Page.captureScreenshot", {
    format: "png",
  });
  await fs.writeFile(
    new URL(`../.next/wishlist-${box.viewport}.png`, import.meta.url),
    Buffer.from(toastScreenshot.data, "base64"),
  );
  assert.ok(
    Math.abs(box.x + box.width / 2 - box.viewport / 2) < 2,
    "toast is centered",
  );
  assert.ok(box.y >= 0 && box.y < 70, "toast appears at top");
  assert.ok(
    box.x >= 0 && box.x + box.width <= box.viewport,
    "toast fits viewport",
  );
  assert.match(box.blur, /blur/);
  assert.match(box.background, /0\.78|78%/);
  assert.match(box.animation, /fade-down/);
  assert.equal(box.live, "polite");
  await until(`!${loginToast}`, "toast auto-dismisses");
}

try {
  await call("Runtime.enable");
  await call("Page.enable");
  await resize(1440, false);
  await call("Page.navigate", { url: origin });
  await until(
    `Boolean(document.querySelector('#testimonials-title') && document.readyState === 'complete')`,
    "homepage hydrated",
  );
  const rendered = await evaluate(
    `Array.from(document.querySelectorAll('[aria-labelledby="testimonials-title"] li')).map(e=>({name:e.querySelector('figcaption p').textContent,text:e.querySelector('blockquote')?.textContent,date:e.querySelector('time')?.dateTime,rating:e.querySelector('[role="img"]')?.getAttribute('aria-label')}))`,
  );
  assert.equal(rendered.length, reviews.length);
  reviews.forEach((review, index) => {
    assert.equal(rendered[index].name, review.user.name);
    assert.equal(rendered[index].text, review.snippet);
    assert.equal(rendered[index].date, review.iso_date);
    assert.equal(rendered[index].rating, `${review.rating} out of 5 stars`);
  });
  for (const [width, columns] of [
    [1440, 3],
    [768, 2],
    [390, 1],
    [320, 1],
  ]) {
    await resize(width, width < 640);
    assert.equal(
      await evaluate(
        `getComputedStyle(document.querySelector('[aria-labelledby="testimonials-title"] ul')).gridTemplateColumns.split(' ').length`,
      ),
      columns,
    );
    assert.ok(
      await evaluate(`document.documentElement.scrollWidth <= innerWidth`),
      `no horizontal overflow at ${width}px`,
    );
    if (width === 390 || width === 1440) {
      await evaluate(
        `document.querySelector('[aria-labelledby="testimonials-title"]').scrollIntoView({behavior:'instant'})`,
      );
      const screenshot = await call("Page.captureScreenshot", {
        format: "png",
      });
      await fs.writeFile(
        new URL(`../.next/reviews-${width}.png`, import.meta.url),
        Buffer.from(screenshot.data, "base64"),
      );
    }
  }
  console.log(
    "PASS: all 26 JSON reviews, dates, ratings; responsive grid at 320/390/768/1440px",
  );
  await call("Page.navigate", { url: `${origin}/products` });
  await until(
    `Boolean(${wishlist} && Object.keys(${wishlist}).some(key=>key.startsWith('__reactFiber')))`,
    "catalog hydrated",
  );
  // Find the mounted Redux provider; StrictMode also creates a discarded store.
  await evaluate(`(() => {
    const button = ${wishlist};
    let fiber = button[Object.keys(button).find(key=>key.startsWith('__reactFiber'))];
    while (fiber) {
      const store = fiber.memoizedProps?.value?.store || fiber.memoizedProps?.store;
      if (store?.getState && store?.dispatch) { window.__testStore = store; return; }
      fiber = fiber.return;
    }
    throw new Error('Mounted Redux store not found');
  })()`);
  await evaluate(
    `window.__testStore.dispatch({type:'auth/setAuthStatus',payload:'unauthenticated'})`,
  );
  await until(`!${wishlist}.disabled`, "guest state ready");
  await resize(390, true);
  await checkGuestToast();
  await resize(1440, false);
  await checkGuestToast();
  const productUrl = await evaluate(
    `${wishlist}.closest('article').querySelector('a').href`,
  );
  await evaluate(`${wishlist}.closest('article').querySelector('a').click()`);
  await until(
    `Boolean(${share} && ${wishlist} && !${wishlist}.disabled)`,
    "product page hydrated",
  );
  await checkGuestToast();
  await resize(390, true);
  assert.ok(
    await evaluate(
      `${share}.getBoundingClientRect().width >= 44 && ${wishlist}.getBoundingClientRect().width >= 44`,
    ),
  );
  assert.equal(
    await evaluate(
      `Array.from(document.querySelectorAll('button')).filter(e=>e.textContent.trim()==='Add to bag' && e.getBoundingClientRect().width>0).length`,
    ),
    1,
  );
  await checkGuestToast();
  console.log(
    "PASS: mobile/desktop guest wishlist toast deduplicates, animates and expires without Redux changes",
  );

  await evaluate(
    `window.__testStore.dispatch({type:'auth/setAuthenticatedUser',payload:{uid:'test-only',fullName:'Test',phoneNumber:''}})`,
  );
  await evaluate(`${wishlist}.click()`);
  await until(
    `Boolean(document.querySelector('button[aria-pressed="true"]'))`,
    "signed-in save",
  );
  const savedId = await evaluate(
    `window.__testStore.getState().wishlist.productIds[0]`,
  );
  assert.ok(savedId);
  assert.equal(await evaluate(loginToast), null);
  await evaluate(
    `document.querySelector('button[aria-pressed="true"]').click()`,
  );
  assert.deepEqual(
    await evaluate(`window.__testStore.getState().wishlist.productIds`),
    [],
  );
  console.log(
    "PASS: signed-in wishlist saves/removes using the real Redux store, without login toast",
  );
  await evaluate(`${wishlist}.click()`);
  await evaluate(
    `window.__testStore.dispatch({type:'auth/setAuthStatus',payload:'unauthenticated'})`,
  );
  assert.deepEqual(
    await evaluate(`window.__testStore.getState().wishlist.productIds`),
    [],
  );
  console.log("PASS: signing out clears in-memory wishlist selections");

  await evaluate(
    `Object.defineProperty(navigator,'share',{configurable:true,value:async data=>{window.__shared=data}})`,
  );
  await clickShare();
  await until(`!${share}.disabled`, "native share finishes");
  const shared = await evaluate(`window.__shared`);
  assert.equal(shared.url, productUrl);
  assert.equal(
    shared.title,
    await evaluate(`document.querySelector('h1').textContent`),
  );
  await evaluate(
    `Object.defineProperty(navigator,'share',{configurable:true,value:async()=>{throw new DOMException('Cancelled','AbortError')}})`,
  );
  await clickShare();
  await until(`!${share}.disabled`, "cancel finishes");
  assert.equal(
    await evaluate(`document.querySelector('[data-rht-toaster]').textContent`),
    "",
  );
  console.log(
    "PASS: Web Share payload and graceful cancellation (simulated native API)",
  );

  await evaluate(
    `Object.defineProperty(navigator,'share',{configurable:true,value:undefined}); Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>{window.__copied=value}}})`,
  );
  await clickShare();
  await until(
    `document.querySelector('[data-rht-toaster]').textContent.includes('Link copied to clipboard.')`,
    "clipboard success",
  );
  assert.equal(await evaluate(`window.__copied`), productUrl);
  await until(
    `!document.querySelector('[data-rht-toaster]').textContent`,
    "success toast expires",
  );
  await evaluate(
    `Object.defineProperty(navigator,'share',{configurable:true,value:async()=>{throw new DOMException('Denied','NotAllowedError')}}); window.__copied=null`,
  );
  await clickShare();
  await until(`window.__copied===location.href`, "failed share uses clipboard");
  await until(
    `!document.querySelector('[data-rht-toaster]').textContent`,
    "success toast expires",
  );

  await evaluate(
    `Object.defineProperty(navigator,'share',{configurable:true,value:undefined}); Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw new DOMException('Denied','NotAllowedError')}}}); window.__originalCopy=document.execCommand; document.execCommand=command=>{window.__legacyCopy={command,value:document.activeElement.value};return true}`,
  );
  await clickShare();
  await until(`Boolean(window.__legacyCopy)`, "legacy clipboard");
  assert.deepEqual(await evaluate(`window.__legacyCopy`), {
    command: "copy",
    value: productUrl,
  });
  assert.equal(
    await evaluate(
      `document.querySelector('textarea[aria-label="Product link"]')`,
    ),
    null,
  );
  await until(
    `!document.querySelector('[data-rht-toaster]').textContent`,
    "success toast expires",
  );
  await evaluate(`document.execCommand=()=>false`);
  await clickShare();
  await until(
    `document.querySelector('[data-rht-toaster]').textContent.includes('Unable to copy the link.')`,
    "copy failure feedback",
  );
  assert.equal(await evaluate(`${share}.disabled`), false);
  assert.deepEqual(errors, []);
  console.log(
    "PASS: clipboard fallback, native failure fallback, legacy copy, total copy failure; no uncaught browser errors",
  );
} finally {
  socket.close();
  await fetch(`${debugOrigin}/json/close/${target.id}`);
}

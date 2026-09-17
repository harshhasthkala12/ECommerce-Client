// Run against the actual Next.js frontend and product-workflow-fixture-server.cjs.
// Catalog fixtures are read only. This test never submits an order.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
const persistentId = (value) =>
  createHash("sha256").update(value).digest("hex").slice(0, 24);
const origin = process.env.CHECKOUT_TEST_ORIGIN ?? "http://localhost:3102";
const debug = process.env.CHROME_DEBUG_ORIGIN ?? "http://127.0.0.1:9224";
const target = await fetch(`${debug}/json/new?about:blank`, {
  method: "PUT",
}).then((r) => r.json());
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve) =>
  socket.addEventListener("open", resolve, { once: true }),
);
let sequence = 0;
const pending = new Map(),
  exceptions = [],
  errors = [];
const call = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = ++sequence;
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
socket.addEventListener("message", ({ data }) => {
  const message = JSON.parse(data);
  if (message.id) {
    const p = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) p.reject(new Error(message.error.message));
    else p.resolve(message.result);
  } else if (message.method === "Runtime.exceptionThrown")
    exceptions.push(message.params.exceptionDetails);
  else if (
    message.method === "Runtime.consoleAPICalled" &&
    message.params.type === "error"
  )
    errors.push(
      message.params.args.map((a) => a.value ?? a.description ?? "").join(" "),
    );
});
async function evaluate(expression) {
  const r = await call("Runtime.evaluate", {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (r.exceptionDetails)
    throw new Error(
      r.exceptionDetails.exception?.description ?? r.exceptionDetails.text,
    );
  return r.result.value;
}
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(expression, label) {
  for (let i = 0; i < 180; i++) {
    if (await evaluate(`Boolean(document.body && (${expression}))`)) return;
    await sleep(200);
  }
  const state = await evaluate(
    "JSON.stringify({drafts:Object.keys(localStorage).filter(key=>key.startsWith('product-customization-')).map(key=>({key,value:JSON.parse(localStorage.getItem(key)).selectedVariantSku})), alerts:Array.from(document.querySelectorAll('[role=alert]')).map(el=>el.textContent)})",
  );
  throw new Error(`Timed out: ${label}; ${state}`);
}
const click = async (text) => {
  await until(
    `Array.from(document.querySelectorAll('#main-content button')).some(b=>b.textContent.trim()===${JSON.stringify(text)} && !b.disabled)`,
    `enabled ${text}`,
  );
  return evaluate(
    `Array.from(document.querySelectorAll('#main-content button')).find(b=>b.textContent.trim()===${JSON.stringify(text)} && !b.disabled).click()`,
  );
};
const draft = () =>
  evaluate(
    `JSON.parse(localStorage.getItem('product-customization-${persistentId("fixture-multiple")}'))`,
  );
const cart = () =>
  evaluate(`JSON.parse(localStorage.getItem('hhk-cart')).items`);
const image = () =>
  evaluate(
    `new URL(document.querySelector('[aria-label="Product images"] img.opacity-100').src).searchParams.get('url')`,
  );
const activeSku = (sku) =>
  until(
    `document.querySelector('#main-content').textContent.includes('SKU: ${sku}')`,
    sku,
  );
const png =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a1ioAAAAASUVORK5CYII=";
try {
  await call("Page.enable");
  await call("Runtime.enable");
  await call("Emulation.setDeviceMetricsOverride", {
    width: 1280,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await call("Page.addScriptToEvaluateOnNewDocument", {
    source: `if(!sessionStorage.getItem('workflow-seeded')){localStorage.clear();sessionStorage.setItem('workflow-seeded','true');}`,
  });
  await call("Page.navigate", { url: `${origin}/products/fixture-multiple` });
  await activeSku("SR");
  await until(
    `JSON.parse(localStorage.getItem('product-customization-${persistentId("fixture-multiple")}')??'null')?.selectedVariantSku==='SR'`,
    "draft restored",
  );
  assert.equal(await image(), "/images/banner/mobile3.webp");
  assert.equal(
    await evaluate(
      `document.querySelectorAll('[role="tablist"] button').length`,
    ),
    3,
  );
  assert.equal(
    await evaluate(
      `Array.from(document.querySelectorAll('#main-content button')).find(b=>b.textContent==='Blue').disabled`,
    ),
    true,
  );
  await click("Large");
  await activeSku("LR");
  assert.equal(await image(), "/images/banner/mobile1.webp");
  assert.equal(
    await evaluate(
      `document.querySelector('#main-content').textContent.includes('234.56')`,
    ),
    true,
  );
  await click("Blue");
  await activeSku("LB");
  assert.equal(await image(), "/images/banner/mobile4.webp");
  assert.equal(
    await evaluate(
      `document.querySelectorAll('[role="tablist"] button').length`,
    ),
    4,
  );
  await evaluate(`(() => {
    const area=document.querySelector('textarea');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(area,'Hello');area.dispatchEvent(new Event('input',{bubbles:true}));
    const link=document.querySelector('input[type="url"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(link,'https://open.spotify.com/track/123');link.dispatchEvent(new Event('input',{bubbles:true}));
    const bytes=Uint8Array.from(atob('${png}'),c=>c.charCodeAt(0));const transfer=new DataTransfer();transfer.items.add(new File([bytes],'photo.png',{type:'image/png'}));const input=document.querySelector('input[type="file"]');input.files=transfer.files;input.dispatchEvent(new Event('change',{bubbles:true}));
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(area,'Edited during file read');area.dispatchEvent(new Event('input',{bubbles:true}));
  })()`);
  await until(
    `JSON.parse(localStorage.getItem('product-customization-${persistentId("fixture-multiple")}')).images.length===1`,
    "image autosaved",
  );
  assert.equal((await draft()).text, "Edited during file read");
  assert.equal((await draft()).selectedVariantSku, "LB");
  await call("Page.reload");
  await activeSku("LB");
  await until(
    `document.querySelector('textarea')?.value==='Edited during file read'`,
    "text restored",
  );
  assert.equal(
    await evaluate(`document.querySelector('input[type="url"]').value`),
    "https://open.spotify.com/track/123",
  );
  assert.equal(await image(), "/images/banner/mobile4.webp");
  await evaluate(
    `document.querySelectorAll('[role="tablist"] button')[2].click()`,
  );
  const thumbImage = await image();
  await evaluate(
    `(() => {const t=document.querySelector('textarea');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(t,'Latest');t.dispatchEvent(new Event('input',{bubbles:true}));})()`,
  );
  assert.equal(await image(), thumbImage, "text edits preserve thumbnail");
  await click("Red");
  await activeSku("LR");
  await click("Blue");
  await activeSku("LB");
  assert.equal(
    await image(),
    "/images/banner/mobile4.webp",
    "returning to a SKU restores its image rather than an old thumbnail",
  );
  await click("Add to bag");
  await until(
    `JSON.parse(localStorage.getItem('hhk-cart')).items.length===1`,
    "cart added",
  );
  let items = await cart();
  assert.equal(items[0].variantSku, "LB");
  assert.equal(items[0].product.price, 0);
  assert.equal(items[0].product.image, "/images/banner/mobile4.webp");
  assert.equal(items[0].customization.text, "Latest");
  assert.equal(items[0].customization.images.length, 1);
  await evaluate(
    `document.querySelector('button[aria-label="Close cart"]').click()`,
  );
  await sleep(1900);
  await click("Add to bag");
  await until(
    `JSON.parse(localStorage.getItem('hhk-cart')).items[0].quantity===2`,
    "same variant merges",
  );
  await evaluate(
    `document.querySelector('button[aria-label="Close cart"]').click()`,
  );
  await click("Red");
  await activeSku("LR");
  await sleep(1900);
  await click("Add to bag");
  await until(
    `JSON.parse(localStorage.getItem('hhk-cart')).items.length===2`,
    "different variant line",
  );
  items = await cart();
  assert.equal(items[1].product.price, 234.56);
  assert.equal(items[1].product.image, "/images/banner/mobile1.webp");
  await call("Page.navigate", { url: `${origin}/cart` });
  await until(
    `document.body.textContent.includes('SKU: LB') && document.body.textContent.includes('SKU: LR')`,
    "cart variants rendered",
  );
  assert.equal(
    await evaluate(
      `document.querySelector('#main-content').textContent.includes('234.56')`,
    ),
    true,
  );
  await evaluate(
    `document.querySelector('#main-content button[aria-label="Increase quantity"]').click()`,
  );
  await until(
    `JSON.parse(localStorage.getItem('hhk-cart')).items[0].quantity===3`,
    "increment",
  );
  await evaluate(
    `document.querySelector('#main-content button[aria-label="Decrease quantity"]').click()`,
  );
  await until(
    `JSON.parse(localStorage.getItem('hhk-cart')).items[0].quantity===2`,
    "decrement",
  );
  await click("Checkout");
  await until(
    `document.querySelector('input[name="shipping.fullName"]')`,
    "checkout opened",
  );
  // This script never submits checkout: upload and order writes belong to the intercepted checkout test.
  assert.equal(
    await evaluate(
      `document.querySelector('[aria-labelledby="checkout-title"]').textContent.includes('SKU: LB') && document.querySelector('[aria-labelledby="checkout-title"]').textContent.includes('234.56')`,
    ),
    true,
  );
  await evaluate(
    `document.querySelector('button[aria-label="Close checkout"]').click()`,
  );
  await call("Emulation.setDeviceMetricsOverride", {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  assert.equal(
    await evaluate(`document.documentElement.scrollWidth<=window.innerWidth+1`),
    true,
    "mobile no horizontal overflow",
  );
  await call("Page.navigate", { url: `${origin}/products/fixture-multiple` });
  await activeSku("LR");
  await evaluate(
    `localStorage.setItem('product-customization-${persistentId("fixture-multiple")}',JSON.stringify({...JSON.parse(localStorage.getItem('product-customization-${persistentId("fixture-multiple")}')),selectedVariantSku:'REMOVED-SKU'}))`,
  );
  await call("Page.reload");
  await activeSku("SR");
  await until(
    `JSON.parse(localStorage.getItem('product-customization-${persistentId("fixture-multiple")}')).selectedVariantSku==='SR'`,
    "missing variant SKU repaired",
  );
  assert.equal((await draft()).text, "Latest");
  await evaluate(
    `Array.from(document.querySelectorAll('header button')).find(b=>b.getAttribute('aria-label')?.includes('bag')||b.getAttribute('aria-label')?.includes('cart'))?.click()`,
  );
  // Trigger the existing drawer from the PDP by adding the current active option.
  await click("Add to bag");
  await until(
    `document.querySelector('[aria-labelledby="cart-drawer-title"]')?.parentElement.getAttribute('aria-hidden')==='false'`,
    "drawer open for cleanup",
  );
  await evaluate(
    `Array.from(document.querySelectorAll('[aria-labelledby="cart-drawer-title"] button[aria-label="Remove Test fixture-multiple"]')).forEach(b=>b.click())`,
  );
  await until(
    `localStorage.getItem('product-customization-${persistentId("fixture-multiple")}')===null && document.querySelector('textarea').value===''`,
    "last line clears mounted PDP draft",
  );
  await sleep(500);
  assert.equal(
    await evaluate(
      `localStorage.getItem('product-customization-${persistentId("fixture-multiple")}')`,
    ),
    null,
    "autosave must not recreate cleared draft",
  );
  await evaluate(
    `document.querySelector('button[aria-label="Close cart"]').click()`,
  );
  await call("Page.navigate", { url: `${origin}/products/fixture-single` });
  await activeSku("ONE");
  await until(
    `document.querySelector('button:not([disabled])') && JSON.parse(localStorage.getItem('product-customization-${persistentId("fixture-single")}')??'null')?.selectedVariantSku==='ONE'`,
    "single restore",
  );
  await call("Page.reload");
  await activeSku("ONE");
  assert.equal(await image(), "/images/banner/mobile2.webp");
  await click("Add to bag");
  await until(
    `JSON.parse(localStorage.getItem('hhk-cart')).items.some(i=>i.variantSku==='ONE')`,
    "single add",
  );
  assert.equal(
    (await cart()).find((i) => i.variantSku === "ONE").product.price,
    89.95,
  );
  await call("Page.navigate", { url: `${origin}/products/fixture-ordinary` });
  await until(
    `document.querySelector('#product-title')?.textContent.includes('fixture-ordinary') && localStorage.getItem('product-customization-${persistentId("fixture-ordinary")}')!==null`,
    "default variant loaded",
  );
  await click("Add to bag");
  await until(
    `JSON.parse(localStorage.getItem('hhk-cart')).items.some(i=>i.productId==='${persistentId("fixture-ordinary")}')`,
    "default variant add",
  );
  const ordinary = (await cart()).find(
    (i) => i.productId === persistentId("fixture-ordinary"),
  );
  assert.equal(ordinary.product.price, 49.95);
  assert.equal(ordinary.variantSku, "DEFAULT");
  assert.equal(ordinary.variantId, undefined);
  assert.equal(ordinary.product.image, "/images/banner/mobile1.webp");
  await call("Page.navigate", { url: `${origin}/products/fixture-inactive` });
  await until(
    `document.querySelector('#product-title')?.textContent.includes('fixture-inactive')`,
    "inactive loaded",
  );
  assert.equal(
    await evaluate(
      `Array.from(document.querySelectorAll('#main-content button')).filter(b=>b.textContent.includes('Add to bag')).every(b=>b.disabled)`,
    ),
    true,
  );
  assert.deepEqual(exceptions, []);
  assert.deepEqual(
    errors.filter((error) =>
      /hydration|uncaught|maximum update|cannot update/i.test(error),
    ),
    [],
  );
  console.log(
    "PASS: unchanged ProductHero, SKU-only variants, two attributes, impossible combinations, variant price/image switching, gallery deduplication, stable thumbnails, async customization, autosave/reload, fallback SKU, same/different variant cart lines, quantity controls, single/default/inactive variants and mobile layout; no uncaught/hydration errors.",
  );
} finally {
  await call("Page.close");
  socket.close();
}

// Requires the frontend and a disposable Chrome session with remote debugging.
// All order writes and Firebase Storage requests are intercepted in this test tab.
import assert from "node:assert/strict";

const origin = process.env.CHECKOUT_TEST_ORIGIN ?? "http://localhost:3000";
const debugOrigin = process.env.CHROME_DEBUG_ORIGIN ?? "http://127.0.0.1:9224";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const target = await fetch(`${debugOrigin}/json/new?about:blank`, {
  method: "PUT",
}).then((response) => response.json());
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve) =>
  socket.addEventListener("open", resolve, { once: true }),
);
let sequence = 0;
const pending = new Map();
let failure;
let uploadFails = true;
let orderFails = true;
let uploads = 0;
const requests = [];
const discountRequests = [];
const discountType = process.env.DISCOUNT_TEST_TYPE ?? "PERCENTAGE";
const discountAmount = discountType === "AMOUNT" ? 37 : 27;
const appliedDiscount = {
  discountId: "DISC-0001",
  title: "TEAMHHK3176",
  discountMode: "UPTO",
  discountType,
  value: discountType === "AMOUNT" ? 200 : 50,
};
const events = [];
const call = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = ++sequence;
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
socket.addEventListener("message", ({ data }) => {
  const message = JSON.parse(data);
  if (message.id) {
    const request = pending.get(message.id);
    if (request) {
      pending.delete(message.id);
      if (message.error) request.reject(new Error(message.error.message));
      else request.resolve(message.result);
    }
  } else if (message.method === "Fetch.requestPaused") {
    void intercept(message.params).catch((error) => {
      failure = error;
    });
  }
});

async function intercept({ requestId, request }) {
  const url = new URL(request.url);
  const storage = url.hostname === "firebasestorage.googleapis.com";
  const order = url.pathname.endsWith("/orders");
  const discount = url.pathname.endsWith("/orders/validate-discount");
  const catalog = url.pathname === "/products/test-custom-gift";
  if (!storage && !order && !catalog && !discount)
    return call("Fetch.continueRequest", { requestId });
  let status = 200;
  let body = {};
  if (request.method !== "OPTIONS") {
    if (catalog) {
      body = {
        success: true,
        data: {
          _id: "507f1f77bcf86cd799439011",
          productId: "checkout-test-product",
          pricing: 100,
          variants: [
            {
              sku: "DEFAULT",
              name: "Gift option",
              attributes: {},
              price: 100,
              isActive: true,
              isAvailable: true,
            },
          ],
          isAvailable: true,
          customization: { text: true, images: true, spotifyLink: true },
        },
      };
    } else if (storage) {
      const bucket = url.pathname.match(/\/b\/([^/]+)/)?.[1] ?? "test";
      const name =
        url.searchParams.get("name") ??
        decodeURIComponent(url.pathname.split("/o/")[1] ?? "image");
      if (request.method === "POST") {
        uploads++;
        events.push("upload");
      }
      if (uploadFails && request.method === "POST") {
        status = 403;
        body = { error: { code: 403, message: "Test upload denied" } };
      } else {
        body = {
          name,
          bucket,
          size: "68",
          contentType: "image/png",
          generation: "1",
          metageneration: "1",
          downloadTokens: "test-download-token",
        };
      }
    } else if (discount && request.method === "POST") {
      const payload = JSON.parse(request.postData);
      discountRequests.push(payload);
      const messages = {
        INVALID: "Invalid discount code",
        STOPPED: "This discount code is inactive",
        EXPIRED: "This discount has expired",
        SCHEDULED: "This discount is not active yet",
        UNAVAILABLE: "This discount is unavailable",
      };
      if (messages[payload.discountCode]) {
        status = 400;
        body = {
          success: false,
          message: messages[payload.discountCode],
          errorCode: "DISCOUNT_TEST_REJECTED",
        };
      } else {
        assert.equal(payload.discountCode, appliedDiscount.title);
        assert.deepEqual(payload.items, [
          { variantSku: "DEFAULT", quantity: 1 },
        ]);
        body = {
          success: true,
          data: {
            appliedDiscount,
            pricing: {
              currency: "INR",
              subtotal: 100,
              shippingFee: 40,
              discount: discountAmount,
              grandTotal: 140 - discountAmount,
            },
            discountQuote: payload.checkoutSessionId + "." + "A".repeat(43),
          },
        };
      }
    } else if (request.method === "POST") {
      events.push("order");
      requests.push({
        headers: request.headers,
        payload: JSON.parse(request.postData),
      });
      await sleep(300);
      if (orderFails) {
        status = 500;
        body = { success: false, message: "Test order failure" };
      } else {
        body = {
          success: true,
          data: {
            accessToken: "saved-guest-token",
            order: {
              orderNumber: "TEST-ONLY",
              pricing: {
                currency: "INR",
                subtotal: 100,
                shippingFee: 40,
                discount: discountAmount,
                grandTotal: 140 - discountAmount,
              },
              appliedDiscount,
              payment: { method: "cod", status: "pending" },
            },
          },
        };
      }
    }
  }
  await call("Fetch.fulfillRequest", {
    requestId,
    responseCode: status,
    responseHeaders: [
      { name: "Content-Type", value: "application/json" },
      { name: "Access-Control-Allow-Origin", value: origin },
      { name: "Access-Control-Allow-Credentials", value: "true" },
      { name: "Access-Control-Allow-Methods", value: "POST, GET, OPTIONS" },
      {
        name: "Access-Control-Allow-Headers",
        value:
          request.headers["Access-Control-Request-Headers"] ??
          "content-type, authorization, idempotency-key, x-order-access-token, x-firebase-storage-version, x-goog-upload-protocol",
      },
    ],
    body: Buffer.from(JSON.stringify(body)).toString("base64"),
  });
}

const evaluate = async (expression) => {
  if (failure) throw failure;
  const response = await call("Runtime.evaluate", {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (response.exceptionDetails)
    throw new Error(
      response.exceptionDetails.exception?.description ??
        response.exceptionDetails.text,
    );
  return response.result.value;
};
async function until(expression, label) {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (await evaluate(`document.body && (${expression})`)) return;
    await sleep(200);
  }
  const state = await evaluate(
    "JSON.stringify({alerts:Array.from(document.querySelectorAll('[role=alert]')).map(el=>el.textContent), invalid:Array.from(document.querySelectorAll('[aria-invalid=true]')).map(el=>el.getAttribute('name')), buttons:Array.from(document.querySelectorAll('button[type=submit]')).map(el=>({text:el.textContent,disabled:el.disabled}))})",
  );
  throw new Error(
    `Timed out: ${label}; uploads=${uploads}; orders=${requests.length}; ${state}`,
  );
}
const png =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a1ioAAAAASUVORK5CYII=";
const fixture = {
  productId: "checkout-test-product",
  variantSku: "DEFAULT",
  quantity: 1,
  product: { name: "Test custom gift", slug: "test-custom-gift", price: 100 },
  customization: {
    text: "Happy Birthday",
    images: [png],
    spotifyLink: "https://open.spotify.com/track/123",
  },
};

try {
  await call("Page.enable");
  await call("Runtime.enable");
  await call("Fetch.enable", {
    patterns: [{ urlPattern: "*", requestStage: "Request" }],
  });
  await call("Emulation.setDeviceMetricsOverride", {
    width: 1280,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await call("Page.addScriptToEvaluateOnNewDocument", {
    source: `
    if (!sessionStorage.getItem('checkout-test-seeded')) {
      localStorage.setItem('hhk-cart', JSON.stringify({version:1,items:[${JSON.stringify(fixture)}]}));
      localStorage.setItem('hhk-order-access-token', 'original-guest-token');
      localStorage.setItem('product-customization-checkout-test-product', JSON.stringify({text:'Happy Birthday',images:[],spotifyLink:'',selectedVariantSku:''}));
      localStorage.setItem('product-customization-orphan', JSON.stringify({text:'Old unused draft'}));
      sessionStorage.setItem('checkout-test-seeded','true');
    }
    window.previewURLs = new Set();
    const create = URL.createObjectURL.bind(URL), revoke = URL.revokeObjectURL.bind(URL);
    URL.createObjectURL = (blob) => { const url = create(blob); window.previewURLs.add(url); return url; };
    URL.revokeObjectURL = (url) => { window.previewURLs.delete(url); revoke(url); };
  `,
  });
  await call("Page.navigate", { url: `${origin}/cart` });
  await until(
    `document.body.textContent.includes('Happy Birthday')`,
    "cart restored",
  );
  await until(`window.previewURLs.size > 0`, "object URL preview");
  assert.equal(uploads, 0, "cart must not upload");
  await call("Page.reload");
  await until(
    `document.body.textContent.includes('Happy Birthday') && window.previewURLs.size > 0`,
    "customization survives refresh",
  );
  await evaluate(
    `Array.from(document.querySelectorAll('button')).find(el=>el.textContent.trim()==='Checkout').click()`,
  );
  await until(
    `document.querySelector('[aria-labelledby="checkout-title"]')?.parentElement.getAttribute('aria-hidden') === 'false'`,
    "checkout open",
  );
  const enterDiscount = async (code, viaEnter = false) => {
    await evaluate(
      `(() => { const input = document.querySelector('#checkout-discount-code'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,${JSON.stringify(code)}); input.dispatchEvent(new Event('input',{bubbles:true})); input.dispatchEvent(new Event('change',{bubbles:true})); })()`,
    );
    await evaluate(
      viaEnter
        ? `document.querySelector('#checkout-discount-code').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}))`
        : `Array.from(document.querySelectorAll('[aria-labelledby=checkout-title] button')).find(el=>el.textContent.trim()==='Apply').click()`,
    );
  };
  for (const [code, message] of [
    ["INVALID", "Invalid discount code"],
    ["STOPPED", "This discount code is inactive"],
    ["EXPIRED", "This discount has expired"],
    ["SCHEDULED", "This discount is not active yet"],
    ["UNAVAILABLE", "This discount is unavailable"],
  ]) {
    await enterDiscount(code);
    await until(
      `document.querySelector('#checkout-discount-message').textContent === ${JSON.stringify(message)}`,
      `discount ${code} message`,
    );
  }
  await enterDiscount(appliedDiscount.title, true);
  await until(
    `document.querySelector('#checkout-discount-message').textContent === 'Applied successfully'`,
    "authoritative discount applied",
  );
  const quote = await evaluate(
    `JSON.parse(sessionStorage.getItem('hhk.checkout.discount.v1'))`,
  );
  assert.equal(quote.quote.pricing.discount, discountAmount);
  assert.ok(
    await evaluate(
      `document.querySelector('[aria-labelledby=checkout-title] aside').textContent.includes('₹${140 - discountAmount}')`,
    ),
  );
  assert.equal(uploads, 0, "applying a discount does not upload customization");
  await evaluate(
    `Array.from(document.querySelectorAll('[aria-labelledby=checkout-title] button')).find(el=>el.textContent.trim()==='Remove').click()`,
  );
  await until(
    `document.querySelector('#checkout-discount-code').value === ''`,
    "discount removed",
  );
  assert.equal(
    await evaluate(
      `JSON.parse(sessionStorage.getItem('hhk.checkout.discount.v1')).quote`,
    ),
    null,
  );
  assert.ok(
    await evaluate(
      `document.querySelector('[aria-labelledby=checkout-title] aside').textContent.includes('₹140')`,
    ),
  );
  await enterDiscount(appliedDiscount.title);
  await until(
    `document.querySelector('#checkout-discount-message').textContent === 'Applied successfully'`,
    "same stable discount reapplied",
  );
  const savedQuote = await evaluate(
    `JSON.parse(sessionStorage.getItem('hhk.checkout.discount.v1'))`,
  );
  assert.equal(savedQuote.sessionId, quote.sessionId);
  assert.deepEqual(savedQuote.quote, quote.quote);
  const validationsBeforeRetry = discountRequests.length;
  const submit = () =>
    evaluate(
      `document.querySelector('input[name="shipping.fullName"]').form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}))`,
    );
  await submit();
  await until(
    `document.body.textContent.includes('Please complete the highlighted')`,
    "visible validation error",
  );
  assert.equal(requests.length, 0);
  assert.equal(uploads, 0);
  await evaluate(`(() => {
    const shipping = {fullName:'Test Buyer',phone:'+919876543210',email:'',addressLine1:'Test address',addressLine2:'',city:'Delhi',state:'Delhi',postalCode:'110001',country:'IN',landmark:''};
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
    for (const [key,value] of Object.entries(shipping)) {
      const input = document.querySelector('[name="shipping.'+key+'"]');
      set.call(input,value); input.dispatchEvent(new Event('input',{bubbles:true})); input.dispatchEvent(new Event('change',{bubbles:true}));
    }
  })()`);
  await evaluate(`document.querySelector('input[name="billingSame"]').click()`);
  await submit();
  await until(
    `document.querySelector('#billing-fullName-error') !== null`,
    "separate billing validation",
  );
  assert.equal(uploads, 0, "invalid separate billing must block uploads");
  await evaluate(`document.querySelector('input[name="billingSame"]').click()`);
  await submit();
  await until(
    `document.body.textContent.includes("Couldn't upload an image")`,
    "upload error surfaced",
  );
  assert.equal(requests.length, 0, "failed upload must stop order request");
  assert.equal(
    await evaluate(
      `JSON.parse(localStorage.getItem('hhk-cart')).items[0].customization.images[0].startsWith('data:')`,
    ),
    true,
  );
  uploadFails = false;
  await submit();
  await until(
    `document.body.textContent.includes('order service is temporarily unavailable')`,
    "order error surfaced",
  );
  assert.equal(requests.length, 1, "same-as-shipping now reaches POST /orders");
  const uploadsBeforeRetry = uploads;
  assert.equal(
    await evaluate(
      `JSON.parse(localStorage.getItem('hhk-cart')).items[0].customization.images[0].startsWith('https:')`,
    ),
    true,
  );
  const header = (request, name) =>
    Object.entries(request.headers).find(
      ([key]) => key.toLowerCase() === name.toLowerCase(),
    )?.[1];
  const key = header(requests[0], "Idempotency-Key");
  assert.match(
    key,
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
  );
  assert.equal(
    header(requests[0], "X-Order-Access-Token"),
    "original-guest-token",
  );
  assert.equal(
    requests[0].payload.items[0].customization.text,
    "Happy Birthday",
  );
  assert.equal(requests[0].payload.items[0].variantSku, "DEFAULT");
  assert.equal(requests[0].payload.discountCode, appliedDiscount.title);
  assert.equal(requests[0].payload.discountQuote, quote.quote.discountQuote);
  assert.equal("variantId" in requests[0].payload.items[0], false);
  assert.equal("productId" in requests[0].payload.items[0], false);
  assert.ok(
    requests[0].payload.items[0].customization.image.startsWith(
      "https://firebasestorage.googleapis.com/",
    ),
  );
  orderFails = false;
  await call("Page.reload");
  await until(
    `document.body.textContent.includes('Happy Birthday')`,
    "cart survives failed-order reload",
  );
  await evaluate(
    `Array.from(document.querySelectorAll('button')).find(el=>el.textContent.trim()==='Checkout').click()`,
  );
  await until(
    `document.querySelector('[aria-labelledby="checkout-title"]')?.parentElement.getAttribute('aria-hidden') === 'false'`,
    "checkout reopened after reload",
  );
  assert.equal(
    await evaluate(`document.querySelector('#checkout-discount-code').value`),
    appliedDiscount.title,
  );
  assert.equal(
    await evaluate(
      `JSON.parse(sessionStorage.getItem('hhk.checkout.discount.v1')).quote.discountQuote`,
    ),
    quote.quote.discountQuote,
  );
  await evaluate(`(() => {
    const shipping={fullName:'Test Buyer',phone:'+919876543210',email:'',addressLine1:'Test address',addressLine2:'',city:'Delhi',state:'Delhi',postalCode:'110001',country:'IN',landmark:''};
    for(const [key,value] of Object.entries(shipping)){const input=document.querySelector('[name="shipping.'+key+'"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,value);input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));}
  })()`);
  await evaluate(
    `(() => { const form=document.querySelector('input[name="shipping.fullName"]').form; for(let i=0;i<3;i++) form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); })()`,
  );
  await until(
    `document.body.textContent.includes('Thank you for your order.')`,
    "success flow",
  );
  assert.equal(
    requests.length,
    2,
    "rapid clicks only produce one retry request",
  );
  assert.equal(
    uploads,
    uploadsBeforeRetry,
    "API retry must reuse uploaded URLs",
  );
  assert.equal(
    header(requests[1], "Idempotency-Key"),
    key,
    "retry reuses idempotency key",
  );
  assert.deepEqual(requests[1].payload, requests[0].payload);
  assert.equal(
    discountRequests.length,
    validationsBeforeRetry,
    "rerender, upload, network retry and reload must not request a new quote",
  );
  assert.equal(
    await evaluate(`sessionStorage.getItem('hhk.checkout.discount.v1')`),
    null,
    "successful checkout clears its quote",
  );
  assert.equal(
    await evaluate(`JSON.parse(localStorage.getItem('hhk-cart')).items.length`),
    0,
  );
  assert.equal(
    await evaluate(`localStorage.getItem('hhk-order-access-token')`),
    "saved-guest-token",
  );
  assert.equal(
    await evaluate(`localStorage.getItem('hhk-order-submission')`),
    null,
  );
  assert.equal(
    await evaluate(
      `localStorage.getItem('product-customization-checkout-test-product')`,
    ),
    null,
  );
  assert.equal(
    await evaluate(`localStorage.getItem('product-customization-orphan')`),
    null,
  );
  await until(
    `window.previewURLs.size === 0`,
    "preview URLs revoked on success",
  );
  assert.ok(events.indexOf("upload") < events.indexOf("order"));
  const confirmation = await evaluate(
    "document.querySelector('[aria-labelledby=checkout-title]').textContent",
  );
  for (const label of [
    "TEST-ONLY",
    "Subtotal",
    "Shipping",
    "Discount",
    "Grand total",
  ])
    assert.ok(confirmation.includes(label));
  for (const amount of [100, 40, discountAmount, 140 - discountAmount])
    assert.ok(confirmation.includes("₹" + amount));
  assert.equal(confirmation.includes("13,000"), false);
  await call("Emulation.setDeviceMetricsOverride", {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  assert.equal(
    await evaluate(
      "document.documentElement.scrollWidth <= window.innerWidth + 1",
    ),
    true,
  );
  assert.equal(await evaluate("document.body.style.overflow"), "hidden");
  await evaluate(
    "document.querySelector('[aria-labelledby=checkout-title] a').click()",
  );
  await until(
    "document.body.style.overflow !== 'hidden'",
    "continue shopping unlocks scroll",
  );
  await until(
    "window.location.pathname === '/products' && document.querySelector('#main-content')?.textContent.includes('All Products')",
    "continue shopping reaches the catalog",
  );
  console.log(
    `PASS: UPTO ${discountType}, discount status messages, Enter-to-Apply, Remove/reapply, quote persistence across reload, identical quote/body/idempotency on retry, refresh persistence, local previews, validation, upload failure, Firebase URL persistence, actual intercepted POST /orders, headers, duplicate guard, retry without reupload, guest token save, success and preview cleanup.`,
  );
} finally {
  await call("Page.close");
  socket.close();
}

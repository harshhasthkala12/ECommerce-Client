/* Execute the real client modules with an isolated Axios adapter; no live credentials. */
/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");
const { test } = require("node:test");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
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
    const mod = { exports: {} };
    cache.set(filename, mod);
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
      mod,
      mod.exports,
    );
    return mod.exports;
  }
  return load;
}

const mongoId = "507f1f77bcf86cd799439011";
const product = {
  _id: mongoId,
  productId: "HHK-001",
  slug: "test-piece",
  name: "Test piece",
  images: [],
  variants: [],
  pricing: 100,
  ratings: { average: 0 },
  reviewCount: 0,
  tags: [],
  customization: {},
  isAvailable: true,
};
function harness() {
  const requests = [];
  let token = "fresh-firebase-token";
  let saved = [];
  let fail = null;
  let pause = null;
  const load = loader({
    "@/config": {
      env: { apiUrl: "https://backend.example", apiTimeoutMs: 1000 },
    },
    "@/lib/firebase/auth": { getFirebaseIdToken: async () => token },
  });
  const api = load("@/services/api");
  api.apiClient.defaults.adapter = async (config) => {
    requests.push({
      url: api.apiClient.getUri(config),
      method: config.method,
      authorization: config.headers.get("Authorization"),
      body: config.data,
    });
    const failure = fail;
    if (pause) await pause;
    if (failure)
      throw new api.ApiError({
        message: `Backend failure ${failure}`,
        status: failure,
      });
    if (config.method === "post") {
      if (saved.length)
        throw new api.ApiError({ message: "Already liked", status: 409 });
      saved = [product];
    }
    if (config.method === "delete") saved = [];
    return {
      status: 200,
      statusText: "OK",
      config,
      headers: {},
      data: { success: true, data: { products: saved } },
    };
  };
  const auth = load("@/features/auth/store/auth-slice");
  const wishlist = load("@/features/wishlist/store/wishlist-slice");
  const newStore = () =>
    configureStore({
      reducer: { auth: auth.authReducer, wishlist: wishlist.wishlistReducer },
    });
  const store = newStore();
  const login = (target = store, uid = "firebase-uid") =>
    target.dispatch(
      auth.setAuthenticatedUser({
        uid,
        fullName: "Test",
        phoneNumber: "+919000000000",
      }),
    );
  return {
    load,
    api,
    auth,
    wishlist,
    store,
    requests,
    login,
    newStore,
    token: (value) => {
      token = value;
    },
    fail: (value) => {
      fail = value;
    },
    pause: (value) => {
      pause = value;
    },
  };
}

test("authenticated add/remove use central Axios, latest Bearer token, Mongo ID, no customer payload, and shared state", async () => {
  global.window = {};
  const h = harness();
  h.login();
  await h.store.dispatch(h.wishlist.loadWishlist()).unwrap();
  h.token("refreshed-token");
  await h.store
    .dispatch(h.wishlist.changeWishlist({ productId: mongoId, saved: false }))
    .unwrap();
  assert.deepEqual(h.requests.at(-1), {
    url: `https://backend.example/wishlist/${mongoId}`,
    method: "post",
    authorization: "Bearer refreshed-token",
    body: undefined,
  });
  assert.deepEqual(h.store.getState().wishlist.productIds, [mongoId]);
  assert.equal(h.store.getState().wishlist.products[0].name, product.name);
  const refreshed = h.newStore();
  h.login(refreshed);
  await refreshed.dispatch(h.wishlist.loadWishlist()).unwrap();
  assert.deepEqual(refreshed.getState().wishlist.productIds, [mongoId]);
  await h.store
    .dispatch(h.wishlist.changeWishlist({ productId: mongoId, saved: true }))
    .unwrap();
  assert.equal(h.requests.at(-1).method, "delete");
  assert.deepEqual(h.store.getState().wishlist.products, []);
});

test("unresolved/guest auth and missing tokens never send wishlist HTTP requests", async () => {
  global.window = {};
  const h = harness();
  await h.store.dispatch(h.wishlist.loadWishlist());
  await h.store.dispatch(
    h.wishlist.changeWishlist({ productId: mongoId, saved: false }),
  );
  assert.equal(h.requests.length, 0);
  h.store.dispatch(h.auth.setAuthStatus("unauthenticated"));
  await h.store.dispatch(h.wishlist.loadWishlist());
  assert.equal(h.requests.length, 0);
  h.login();
  h.token(null);
  const rejected = await h.store.dispatch(h.wishlist.loadWishlist());
  assert.equal(rejected.error.status, 401);
  assert.equal(h.requests.length, 0);
});

test("409 reconciles already-liked products; invalid IDs and failed add/remove never fake success", async () => {
  global.window = {};
  const h = harness();
  h.login();
  await h.store.dispatch(h.wishlist.loadWishlist()).unwrap();
  await h.store
    .dispatch(h.wishlist.changeWishlist({ productId: mongoId, saved: false }))
    .unwrap();
  await h.store
    .dispatch(h.wishlist.changeWishlist({ productId: mongoId, saved: false }))
    .unwrap();
  assert.equal(h.requests.at(-1).method, "get");
  assert.deepEqual(h.store.getState().wishlist.productIds, [mongoId]);
  h.fail(500);
  await assert.rejects(
    h.store
      .dispatch(h.wishlist.changeWishlist({ productId: mongoId, saved: true }))
      .unwrap(),
  );
  assert.deepEqual(h.store.getState().wishlist.productIds, [mongoId]);
  assert.match(h.store.getState().wishlist.error, /500/);
  h.fail(null);
  const count = h.requests.length;
  await assert.rejects(
    h
      .load("@/services/wishlist/wishlist.service")
      .wishlistService.add(product.productId),
    /MongoDB ID/,
  );
  await assert.rejects(
    async () =>
      h
        .load("@/services/wishlist/wishlist.service")
        .wishlistService.remove(product.slug),
    /MongoDB ID/,
  );
  assert.equal(h.requests.length, count);
  await h.store
    .dispatch(h.wishlist.changeWishlist({ productId: mongoId, saved: true }))
    .unwrap();
  h.fail(500);
  await assert.rejects(
    h.store
      .dispatch(h.wishlist.changeWishlist({ productId: mongoId, saved: false }))
      .unwrap(),
  );
  assert.deepEqual(h.store.getState().wishlist.productIds, []);
});

test("serializes duplicate clicks and discards responses from a signed-out/switched account", async () => {
  global.window = {};
  const h = harness();
  h.login();
  await h.store.dispatch(h.wishlist.loadWishlist()).unwrap();
  let release;
  h.pause(
    new Promise((resolve) => {
      release = resolve;
    }),
  );
  const first = h.store.dispatch(
    h.wishlist.changeWishlist({ productId: mongoId, saved: false }),
  );
  const duplicate = await h.store.dispatch(
    h.wishlist.changeWishlist({ productId: mongoId, saved: false }),
  );
  assert.equal(duplicate.meta.condition, true);
  h.store.dispatch(h.auth.setAuthStatus("unauthenticated"));
  h.login(h.store, "another-account");
  release();
  await first;
  assert.deepEqual(h.store.getState().wishlist.products, []);
  assert.equal(h.store.getState().wishlist.status, "idle");
});

test("Firebase token helper waits for auth readiness and gets a new token each time", async () => {
  global.window = {};
  const calls = [];
  const auth = {
    useDeviceLanguage() {},
    currentUser: null,
    async authStateReady() {
      calls.push("ready");
      this.currentUser = {
        async getIdToken() {
          calls.push("token");
          return `token-${calls.length}`;
        },
      };
    },
  };
  const { getFirebaseIdToken } = loader({
    "firebase/auth": { getAuth: () => auth },
    "./client": { firebaseApp: {} },
  })("@/lib/firebase/auth");
  assert.equal(await getFirebaseIdToken(), "token-2");
  assert.equal(await getFirebaseIdToken(), "token-4");
  assert.deepEqual(calls, ["ready", "token", "ready", "token"]);
});

const navigation = {
  "next/link": {
    __esModule: true,
    default: ({ href, children, ...props }) =>
      React.createElement("a", { href, ...props }, children),
  },
  "next/image": { __esModule: true, default: () => null },
};

test("both product entry points pass _id, never business ID, into the same heart component", () => {
  const ids = [];
  const load = loader({
    ...navigation,
    "react-hot-toast": {
      __esModule: true,
      default: { error() {}, success() {} },
    },
    "@/features/wishlist/ProductWishlistButton": {
      ProductWishlistButton: ({ productId }) => {
        ids.push(productId);
        return null;
      },
    },
    "@/features/cart": { getDefaultCartVariant: () => null },
    "@/features/products": {},
    "@/features/ui": {},
    "@/hooks/redux": {
      useAppDispatch: () => () => {},
      useAppSelector: () => ({}),
    },
    "../VariantSelector/VariantSelector": { VariantSelector: () => null },
    "../Customization/CustomizationInputs": { CustomizationInputs: () => null },
    "../ShareButton/ShareButton": { ShareButton: () => null },
    "../StickyMobileCTA/StickyMobileCTA": { StickyMobileCTA: () => null },
  });
  renderToStaticMarkup(
    React.createElement(
      load("@/components/home/ProductShelf/ProductCard").ProductCard,
      { product },
    ),
  );
  renderToStaticMarkup(
    React.createElement(
      load("@/components/product/ProductInfo/ProductInfo").ProductInfo,
      { product, customization: {} },
    ),
  );
  assert.deepEqual(ids, [mongoId, mongoId]);
});

test("actual heart handler redirects guests, calls the shared action, and fills only after success", async () => {
  const storage = new Map();
  global.sessionStorage = {
    setItem: (key, value) => storage.set(key, value),
    getItem: (key) => storage.get(key),
    removeItem: (key) => storage.delete(key),
  };
  global.window = {
    location: {
      pathname: "/products/test-piece",
      search: "",
      origin: "https://shop.example",
    },
  };
  const h = harness();
  const redirects = [],
    errors = [];
  const load = loader({
    react: { ...React, useSyncExternalStore: () => true },
    "next/navigation": {
      useRouter: () => ({ push: (url) => redirects.push(url) }),
    },
    "@/features/auth/store/auth-hooks": {
      useAuthStatus: () => h.store.getState().auth.status,
    },
    "@/hooks/redux": {
      useAppDispatch: () => h.store.dispatch,
      useAppStore: () => h.store,
    },
    "./store/wishlist-hooks": {
      useWishlistState: () => h.store.getState().wishlist,
      useWishlistError: () => (error) => errors.push(error),
    },
    "./store/wishlist-slice": h.wishlist,
  });
  const Button = load(
    "@/features/wishlist/ProductWishlistButton",
  ).ProductWishlistButton;
  const button = () => Button({ productId: mongoId, name: product.name });
  assert.equal(button().props.disabled, true);
  h.store.dispatch(h.auth.setAuthStatus("unauthenticated"));
  await button().props.onClick();
  assert.equal(h.requests.length, 0);
  assert.match(redirects[0], /^\/auth\?returnTo=/);
  assert.equal(
    load("@/features/wishlist/wishlist-login").takeWishlistLoginProduct(),
    mongoId,
  );
  h.login();
  await h.store.dispatch(h.wishlist.loadWishlist()).unwrap();
  assert.equal(button().props["aria-pressed"], false);
  await button().props.onClick();
  assert.equal(button().props["aria-pressed"], true);
  await button().props.onClick();
  assert.equal(button().props["aria-pressed"], false);
  assert.deepEqual(errors, []);
});

test("wishlist renders saved products, loading, guest login, empty state and retryable failures", () => {
  const h = harness();
  let state = h.store.getState().wishlist;
  let auth = { loading: true, isAuthenticated: false };
  const load = loader({
    ...navigation,
    "@/features/auth": { useAuth: () => auth },
    "@/hooks/redux": { useAppDispatch: () => h.store.dispatch },
    "./store/wishlist-hooks": {
      useWishlistState: () => state,
      useWishlistError: () => () => {},
    },
    "./store/wishlist-slice": h.wishlist,
    "@/components/home/ProductShelf/ProductCard": {
      ProductCard: ({ product }) =>
        React.createElement("article", null, product.name),
    },
  });
  const View = load("@/features/wishlist/WishlistView").WishlistView;
  const render = () => renderToStaticMarkup(React.createElement(View));
  assert.match(render(), /Loading wishlist/);
  auth = { loading: false, isAuthenticated: false };
  assert.match(render(), /returnTo=%2Fwishlist/);
  auth.isAuthenticated = true;
  state = { ...state, status: "ready" };
  assert.match(render(), /haven&#x27;t saved/);
  state = { ...state, products: [product] };
  assert.match(render(), /<article>Test piece<\/article>/);
  state = { ...state, status: "error", error: "Network failed" };
  assert.match(render(), /Network failed/);
  assert.match(render(), /Try again/);
});

test("401 keeps its status through Redux serialization and shared handling signs out/redirects", async () => {
  global.window = {
    location: {
      pathname: "/wishlist",
      search: "",
      origin: "https://shop.example",
    },
  };
  const h = harness();
  h.login();
  h.fail(401);
  const result = await h.store.dispatch(h.wishlist.loadWishlist());
  assert.equal(result.error.status, 401);
  const actions = [];
  const load = loader({
    react: { ...React, useCallback: (fn) => fn },
    "next/navigation": {
      useRouter: () => ({ push: (url) => actions.push(url) }),
    },
    "react-hot-toast": {
      __esModule: true,
      default: { error: (message) => actions.push(message) },
    },
    "@/hooks": {},
    "@/features/auth/AuthProvider": {
      useAuth: () => ({ logout: async () => actions.push("logout") }),
    },
    "./wishlist-slice": h.wishlist,
  });
  await load("@/features/wishlist/store/wishlist-hooks").useWishlistError()(
    result.error,
  );
  assert.equal(actions[1], "logout");
  assert.match(actions[2], /^\/auth\?returnTo=%2Fwishlist/);
});

test("login returns safely to the original page; auth-ready sync loads and resumes the pending add once", async () => {
  const values = new Map();
  global.sessionStorage = {
    setItem: (key, value) => values.set(key, value),
    getItem: (key) => values.get(key),
    removeItem: (key) => values.delete(key),
  };
  global.window = {
    location: {
      pathname: "/products/test-piece",
      search: "",
      origin: "https://shop.example",
    },
  };
  const h = harness();
  const login = h.load("@/features/wishlist/wishlist-login");
  const url = login.wishlistLoginUrl(mongoId);
  window.location.search = new URL(url, window.location.origin).search;
  assert.equal(login.authReturnTo(), "/products/test-piece");
  for (const value of [
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/auth",
  ]) {
    window.location.search = `?returnTo=${encodeURIComponent(value)}`;
    assert.equal(login.authReturnTo(), "/profile");
  }
  const effects = [];
  const load = loader({
    react: { ...React, useEffect: (fn) => effects.push(fn) },
    "@/features/auth/AuthProvider": {
      useAuth: () => ({
        user: h.store.getState().auth.user,
        isAuthenticated: h.store.getState().auth.status === "authenticated",
      }),
    },
    "@/hooks/redux": {
      useAppDispatch: () => h.store.dispatch,
      useAppStore: () => h.store,
    },
    "./store/wishlist-slice": h.wishlist,
    "./store/wishlist-hooks": {
      useWishlistError: () => (error) => {
        throw error;
      },
    },
  });
  const Sync = load("@/features/wishlist/WishlistSync").WishlistSync;
  Sync();
  effects.pop()();
  assert.equal(h.requests.length, 0);
  h.login();
  Sync();
  effects.pop()();
  for (let i = 0; i < 20 && !h.store.getState().wishlist.productIds.length; i++)
    await new Promise(setImmediate);
  assert.deepEqual(h.store.getState().wishlist.productIds, [mongoId]);
  assert.deepEqual(
    h.requests.map((req) => req.method),
    ["get", "post"],
  );
  assert.equal(login.takeWishlistLoginProduct(), undefined);
});

test("header and mobile navigation reflect the same saved IDs", () => {
  let ids = [];
  const load = loader({
    ...navigation,
    "@/features/wishlist/store/wishlist-hooks": {
      useWishlistProductIds: () => ids,
    },
    "@/features/auth/store/auth-hooks": {
      useAuthStatus: () => "authenticated",
    },
    "@/hooks/category": { useCategoryNavigation: () => [] },
    "../BrandLogo": { BrandLogo: () => null },
    "../Search/Search": { Search: () => null },
  });
  const HeaderHeart = load(
    "@/components/layouts/WishlistButton/WishlistButton",
  ).WishlistButton;
  const MobileMenu = load(
    "@/components/layouts/MobileMenu/MobileMenu",
  ).MobileMenu;
  const render = (Component, props = {}) =>
    renderToStaticMarkup(React.createElement(Component, props));
  assert.doesNotMatch(render(HeaderHeart), /fill-current/);
  ids = [mongoId];
  assert.match(render(HeaderHeart), /Wishlist \(1 saved items\)/);
  assert.match(render(HeaderHeart), /fill-current/);
  assert.match(
    render(MobileMenu, { open: true, onClose() {} }),
    /Wishlist \(1 saved items\)/,
  );
  ids = [];
  assert.doesNotMatch(
    render(MobileMenu, { open: true, onClose() {} }),
    /fill-current/,
  );
});

test("malformed responses and failed 409 reconciliation surface errors instead of reporting success", async () => {
  global.window = {};
  const h = harness();
  h.login();
  await h.store.dispatch(h.wishlist.loadWishlist()).unwrap();
  h.api.apiClient.defaults.adapter = async (config) => ({
    config,
    status: 200,
    statusText: "OK",
    headers: {},
    data: { success: true, data: {} },
  });
  const invalid = await h.store.dispatch(
    h.wishlist.changeWishlist({ productId: mongoId, saved: false }),
  );
  assert.match(invalid.error.message, /invalid wishlist/);
  assert.deepEqual(h.store.getState().wishlist.productIds, []);
  h.api.apiClient.defaults.adapter = async (config) => {
    throw new h.api.ApiError({
      message:
        config.method === "post" ? "Already liked" : "Reconciliation failed",
      status: config.method === "post" ? 409 : 500,
    });
  };
  const failed = await h.store.dispatch(
    h.wishlist.changeWishlist({ productId: mongoId, saved: false }),
  );
  assert.match(failed.error.message, /Reconciliation failed/);
  assert.deepEqual(h.store.getState().wishlist.productIds, []);
});

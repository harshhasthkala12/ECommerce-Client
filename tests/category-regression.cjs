/* Execute real TS/TSX modules with the installed compiler; no new dependencies. */
/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");
const { test } = require("node:test");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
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

const envelope = (data) => ({
  success: true,
  timestamp: "2026-09-16T00:00:00Z",
  data,
});
const category = (level = 0) => ({
  id: `id-${level}`,
  name: `Category ${level}`,
  slug: `category-${level}`,
  parent: null,
  children: [],
  level,
  productCount: 7,
  seo: { keywords: [] },
});
const transport = {
  "next/link": {
    __esModule: true,
    default: ({ href, children, ...props }) =>
      React.createElement("a", { ...props, href }, children),
  },
  "next/image": {
    __esModule: true,
    default: (props) => {
      const imageProps = { ...props };
      delete imageProps.fill;
      delete imageProps.priority;
      return React.createElement("img", imageProps);
    },
  },
  "next/navigation": {
    notFound: () => {
      throw new Error("NOT_FOUND");
    },
    useRouter: () => ({ push() {} }),
    usePathname: () => "/products",
    useSearchParams: () => new URLSearchParams(),
  },
};

test("service sends exact level URLs, normalizes legacy fields, and retains Axios product response", async () => {
  const axios = require("axios");
  const requests = [];
  const record = { ...category(), _id: "mongo-id", parent: "mongo-parent" };
  delete record.id;
  delete record.children;
  delete record.productCount;
  const tree = {
    ...record,
    children: [{ ...record, _id: "child-id", children: [] }],
  };
  const client = axios.create({
    baseURL: "http://localhost:8080",
    adapter: async (config) => {
      requests.push({ url: client.getUri(config), signal: config.signal });
      const data = config.url.endsWith("/products")
        ? { products: [], pagination: { total: 0 } }
        : config.url.endsWith("/tree")
          ? [tree]
          : config.url.endsWith("/children") || config.url === "/categories"
            ? [record]
            : record;
      return {
        data: envelope(data),
        status: 200,
        statusText: "OK",
        headers: {},
        config,
      };
    },
  });
  const load = loader();
  const service = loader({
    "@/services/api": {
      apiClient: client,
      ENDPOINTS: load("@/services/api/endpoints").ENDPOINTS,
    },
  })("@/services/category").categoryService;
  const signal = new AbortController().signal;
  const roots = await service.getCategories({ level: 0 }, { signal });
  await service.getCategories({ level: 1 });
  assert.equal(requests[0].url, "http://localhost:8080/categories?level=0");
  assert.equal(requests[1].url, "http://localhost:8080/categories?level=1");
  assert.equal(requests[0].signal, signal);
  assert.equal(roots.data[0].id, "mongo-id");
  assert.equal(roots.data[0].parent, "mongo-parent");
  assert.deepEqual(roots.data[0].children, []);
  assert.equal(roots.data[0].productCount, 0);
  assert.equal("_id" in roots.data[0], false);
  assert.equal(
    (await service.getCategoryBySlug("gift / her")).data.id,
    "mongo-id",
  );
  assert.equal(
    requests.at(-1).url,
    "http://localhost:8080/categories/gift%20%2F%20her",
  );
  assert.equal(
    (await service.getCategoryChildren("gift")).data[0].id,
    "mongo-id",
  );
  assert.equal(
    (await service.getCategoryTree()).data[0].children[0].id,
    "child-id",
  );
  assert.deepEqual(
    (await service.getCategoryProducts("gift", { page: 2 })).data.data.products,
    [],
  );
  assert.equal(
    requests.at(-1).url,
    "http://localhost:8080/categories/gift/products?page=2",
  );
  client.defaults.adapter = async () => {
    throw new Error("backend failed");
  };
  await assert.rejects(service.getCategories({ level: 0 }), /backend failed/);
});

test("level query keys differ and cancellation reaches the shared service", async () => {
  const configurations = [];
  const requests = [];
  const load = loader({
    "@tanstack/react-query": {
      useQuery: (config) => configurations.push(config),
    },
    "@/services/category": {
      categoryService: { getCategories: (...args) => requests.push(args) },
    },
  });
  const { useCategories } = load("@/hooks/category/useCategories");
  useCategories({ level: 0 });
  useCategories({ level: 1 });
  assert.deepEqual(configurations[0].queryKey, [
    "categories",
    "list",
    { level: 0 },
  ]);
  assert.deepEqual(configurations[1].queryKey, [
    "categories",
    "list",
    { level: 1 },
  ]);
  const signal = new AbortController().signal;
  await configurations[0].queryFn({ signal });
  assert.deepEqual(requests[0], [{ level: 0 }, { signal }]);
});

async function renderPage(
  record,
  children = [],
  kind = record.level === 0 ? "products" : "children",
  productFailureStatus,
) {
  const calls = [];
  const { ApiError } = loader()("@/services/api/errors");
  const component = (name) => () =>
    React.createElement("div", { "data-component": name });
  const load = loader({
    ...transport,
    "@/services/api/errors": { ApiError },
    "@/services/category": {
      categoryService: {
        getCategoryBySlug: async (...args) => {
          calls.push(["detail", ...args]);
          return envelope(record);
        },
        getCategoryProducts: async (...args) => {
          calls.push(["products", ...args]);
          if (productFailureStatus)
            throw new ApiError({
              message: "Category products failed",
              status: productFailureStatus,
            });
          return { data: envelope({ products: [], pagination: { total: 0 } }) };
        },
        getCategoryChildren: async (...args) => {
          calls.push(["children", ...args]);
          return envelope(children);
        },
      },
    },
    "@/services/product": {
      productService: {
        getProducts: async (...args) => {
          calls.push(["productFallback", ...args]);
          return { data: envelope({ products: [], pagination: { total: 0 } }) };
        },
      },
    },
    "@/components/product": Object.fromEntries(
      ["ProductGrid", "ProductFilters", "SortSelect", "CatalogPagination"].map(
        (name) => [name, component(name)],
      ),
    ),
  });
  const Page = load(
    "@/components/category/CategoryDetailPage",
  ).CategoryDetailPage;
  const html = renderToStaticMarkup(
    await Page({
      params: Promise.resolve({ slug: record.slug }),
      searchParams: Promise.resolve({ sort: "price_asc", category: "ignored" }),
      kind,
    }),
  );
  return { html, calls };
}

test("level zero renders products/filters/sorting even when parent is non-null", async () => {
  const { html, calls } = await renderPage({
    ...category(),
    parent: "occasion-id",
    children: ["child-id"],
  });
  assert.deepEqual(
    calls.map(([name]) => name),
    ["detail", "products"],
  );
  assert.equal(calls[1][2].sort, "price_asc");
  assert.equal(calls[1][2].category, undefined);
  for (const name of ["ProductGrid", "ProductFilters", "SortSelect"])
    assert.ok(html.includes(`data-component="${name}"`));
  assert.ok(html.includes('id="products"'));
  assert.equal(html.includes('id="child-categories"'), false);
});

test("positive levels render fetched children without products, filters, or sorting", async () => {
  const { html, calls } = await renderPage(category(1), [category(0)]);
  assert.deepEqual(
    calls.map(([name]) => name),
    ["detail", "children"],
  );
  assert.ok(html.includes('href="/categories/category-0"'));
  assert.ok(html.includes('id="child-categories"'));
  for (const name of ["ProductGrid", "ProductFilters", "SortSelect"])
    assert.equal(html.includes(`data-component="${name}"`), false);
  const empty = await renderPage(category(2));
  assert.ok(
    empty.html.includes(
      "No collections are available within this category yet.",
    ),
  );
  assert.deepEqual(
    empty.calls.map(([name]) => name),
    ["detail", "children"],
  );
});

test("404 category detail uses the existing not-found boundary", async () => {
  const { ApiError } = loader()("@/services/api/errors");
  const load = loader({
    ...transport,
    "@/services/api/errors": { ApiError },
    "@/services/category": {
      categoryService: {
        getCategoryBySlug: async () => {
          throw new ApiError({ message: "Missing", status: 404 });
        },
      },
    },
    "@/components/product": {},
    "@/services/product": { productService: {} },
  });
  await assert.rejects(
    load("@/components/category/CategoryDetailPage").CategoryDetailPage({
      params: Promise.resolve({ slug: "missing" }),
      searchParams: Promise.resolve({}),
      kind: "products",
    }),
    /NOT_FOUND/,
  );
});

test("category route families reject the opposite level", async () => {
  await assert.rejects(renderPage(category(0), [], "children"), /NOT_FOUND/);
  await assert.rejects(renderPage(category(1), [], "products"), /NOT_FOUND/);
  const { categoryHref } = loader()("@/lib/category");
  assert.equal(categoryHref("gift / her", 1), "/category/gift%20%2F%20her");
  assert.equal(
    categoryHref("acrylic-cassette-transparent", 0),
    "/categories/acrylic-cassette-transparent",
  );
});

test("a server failure in slug products uses the existing ID filtered catalog", async () => {
  const { html, calls } = await renderPage(category(0), [], "products", 500);
  assert.deepEqual(
    calls.map(([name]) => name),
    ["detail", "products", "productFallback"],
  );
  assert.equal(calls[2][1].category, "id-0");
  assert.ok(html.includes('id="products"'));
  await assert.rejects(renderPage(category(0), [], "products", 400));
});

test("shared product filters show only roots and keep search when category selection is hidden", () => {
  const { ProductFilters } = loader(transport)(
    "@/components/product/ProductListing/ProductFilters",
  );
  const props = {
    categories: [category(0), category(1), category(2)],
    initialValues: {
      search: "",
      category: "",
      rating: "",
      available: false,
      minPrice: "",
      maxPrice: "",
    },
  };
  const html = renderToStaticMarkup(React.createElement(ProductFilters, props));
  assert.ok(html.includes("Category 0"));
  assert.equal(html.includes("Category 1"), false);
  assert.equal(html.includes("Category 2"), false);
  const hidden = renderToStaticMarkup(
    React.createElement(ProductFilters, { ...props, showCategory: false }),
  );
  assert.ok(hidden.includes('type="search"'));
  assert.equal(hidden.includes('name="category"'), false);
});

test("homepage cards handle loading, error, empty, exact level selection, and arbitrary counts", () => {
  let query;
  const levels = [];
  const load = loader({
    ...transport,
    "@/hooks/category": {
      useCategories: ({ level }) => {
        levels.push(level);
        return query;
      },
    },
  });
  const { CategoryCards } = load(
    "@/components/home/CategoryCards/CategoryCards",
  );
  const render = () =>
    renderToStaticMarkup(
      React.createElement(CategoryCards, { level: 1, layout: "grid" }),
    );
  query = { isLoading: true };
  assert.ok(render().includes("Loading collections"));
  query = { isError: true };
  assert.ok(render().includes("Try again"));
  query = { data: envelope([category(0)]) };
  assert.ok(render().includes("No collections are available yet."));
  for (const count of [2, 3, 5, 8]) {
    query = {
      data: envelope([
        ...Array.from({ length: count }, (_, index) => ({
          ...category(1),
          id: `id-${index}`,
          name: `Occasion ${index}`,
        })),
        category(0),
      ]),
    };
    const html = render();
    assert.equal((html.match(/<article/g) ?? []).length, count);
    assert.ok(html.includes('href="/category/category-1"'));
    assert.equal(html.includes("Category 0"), false);
    assert.ok(html.includes("7 Products"));
  }
  assert.ok(levels.every((level) => level === 1));
});

test("homepage circles and category navigation link level zero to the plural route", () => {
  const roots = [category(0), category(1)];
  const load = loader({
    ...transport,
    "@/hooks/category": {
      useCategories: () => ({ data: envelope(roots) }),
    },
  });
  const { CategoryCards } = load(
    "@/components/home/CategoryCards/CategoryCards",
  );
  const html = renderToStaticMarkup(
    React.createElement(CategoryCards, { level: 0 }),
  );
  assert.ok(html.includes('href="/categories/category-0"'));
  assert.equal(html.includes('href="/category/category-1"'), false);

  const navigation = loader({
    "./useCategories": { useCategories: () => ({ data: envelope(roots) }) },
    "@/config/navigation": {
      navigationItems: [{ label: "Categories", href: "/categories" }],
    },
  })("@/hooks/category/useCategoryNavigation").useCategoryNavigation();
  assert.equal(navigation[0].groups[0].links[0].href, "/categories/category-0");
  assert.equal(navigation[0].groups[0].links.length, 1);
});

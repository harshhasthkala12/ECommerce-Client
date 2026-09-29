/* Execute the real Blog TypeScript service with the installed compiler. */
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
    if (!request.startsWith("@/") && !request.startsWith(".")) {
      return Module.createRequire(parent)(request);
    }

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

test("Blog service uses exactly the four Ecommerce Blog operations", async () => {
  const { ENDPOINTS } = loader()("@/services/api/endpoints");
  const calls = [];
  const apiClient = {
    get: async (...args) => {
      calls.push(["get", ...args]);
      return { data: { data: {} } };
    },
    post: async (...args) => {
      calls.push(["post", ...args]);
      return { data: { data: {} } };
    },
  };
  const load = loader({
    "@/services/api": { apiClient, ENDPOINTS },
  });
  const service = load("@/services/blog/blog.service");
  const signal = new AbortController().signal;
  const comment = {
    name: "Reader",
    number: "9876543210",
    comment: "Thoughtful ideas.",
  };

  await service.getBlogs({ page: 2, limit: 12 }, { signal });
  await service.getBlogBySlug("gift guide", { signal });
  await service.likeBlog("gift guide", { signal });
  await service.addBlogComment("gift guide", comment, { signal });

  assert.deepEqual(calls, [
    ["get", "/blogs", { params: { page: 2, limit: 12 }, signal }],
    ["get", "/blogs/gift%20guide", { signal }],
    ["post", "/blogs/gift%20guide/like", undefined, { signal }],
    ["post", "/blogs/gift%20guide/comment", comment, { signal }],
  ]);
});

test("Blog routes stay server-rendered and strip private comment numbers", () => {
  const listing = fs.readFileSync(
    path.join(root, "src/app/blog/(listing)/page.tsx"),
    "utf8",
  );
  const detail = fs.readFileSync(
    path.join(root, "src/app/blog/[slug]/page.tsx"),
    "utf8",
  );

  assert.doesNotMatch(listing, /^\s*["']use client["']/);
  assert.doesNotMatch(detail, /^\s*["']use client["']/);
  assert.match(detail, /blog\.comments\.map\(\(\{ name, comment \}\)/);
  assert.doesNotMatch(detail, /comment\.number|\{\s*number\s*\}/);
  assert.match(detail, /generateMetadata/);
  assert.match(detail, /BlogPosting/);
  assert.match(detail, /dangerouslySetInnerHTML/);
});

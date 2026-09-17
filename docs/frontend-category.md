# Frontend Category Feature

> Historical audit before the hierarchy refactor. For the current implementation, routes, API usage, and verification, see [Frontend Category Refactor](frontend-category-refactor.md).

Implementation audit: 2026-09-16. Scope: the current Website Client working tree, with read-only inspection of the sibling Website Server to verify API contracts. This document describes existing behavior; it does not introduce fixes or new features. Paths are relative to this frontend repository unless prefixed with `../server/`.

### Contents

1. [Overview](#1-overview)
2. [Folder Structure and File Inventory](#2-folder-structure-and-file-inventory)
3. [Category Feature Architecture](#3-category-feature-architecture)
4. [Complete API Usage Audit](#4-complete-api-usage-audit)
5. [Category Service Documentation](#5-category-service-documentation)
6. [Axios Integration](#6-axios-integration)
7. [TypeScript Types and Backend Mapping](#7-typescript-types-and-backend-mapping)
8. [Redux and React Query Integration](#8-redux-and-react-query-integration)
9. [Component Documentation](#9-component-documentation)
10. [Page-by-Page Category Usage](#10-page-by-page-category-usage)
11. [UI Rendering Behavior](#11-ui-rendering-behavior)
12. [Navigation Integration](#12-navigation-integration)
13. [Routing](#13-routing)
14. [Search and Category Interaction](#14-search-and-category-interaction)
15. [Loading States](#15-loading-states)
16. [Error Handling](#16-error-handling)
17. [Responsive Behavior](#17-responsive-behavior)
18. [Performance Behavior](#18-performance-behavior)
19. [Backend Integration Mapping and API Collection](#19-backend-integration-mapping)
20. [Frontend Integration Examples and Walkthroughs](#20-frontend-integration-examples-and-data-flow-walkthroughs)
21. [Developer Debugging Guide](#21-developer-debugging-guide)
22. [File Dependency Map](#22-file-dependency-map)
23. [Future Maintenance Guide](#23-future-maintenance-guide)

## 1. Overview

Categories support collection discovery on the homepage, hierarchical browsing at `/categories`, category-specific product listings at `/categories/[slug]`, and category filtering at `/products`. Two homepage sections use the same root-category data: “A thoughtful gift starts here.” and “Every occasion, made more meaningful.”

The project uses Next.js 16.2.12 App Router, React 19.2.4, TypeScript 5.9.3, Tailwind CSS v4, Axios, TanStack React Query v5, and Redux Toolkit. Category data itself is **not stored in Redux**. Server pages call the category service directly; homepage components use React Query.

### Current implementation issues

These are source-confirmed behaviors, not proposed fixes:

| Issue                                                               | Evidence                                                                                                                                          | Effect                                                                                                                          |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Category normalization requires a field absent from the backend     | `normalizeCategory` calls `ancestors.map(...)`; backend schema, projection, interfaces, and response DTOs have no `ancestors`                     | Nonempty list, tree, detail, and children responses from the inspected backend reject during frontend normalization             |
| Homepage links pass category slugs into an ID-based filter          | `CategoryCards` links to `/products?category=<slug>`; `ProductFilters` uses `category.id`; backend `ProductQueryDto.category` uses `@IsMongoId()` | Clicking a homepage category can produce a backend 400 and the products route error UI                                          |
| Two promotional links also pass a non-ID                            | `Hero` and `PersonalizedBanner` link to `/products?category=personalized`                                                                         | Same ID-versus-slug mismatch                                                                                                    |
| `showCategory={false}` does not hide the category fieldset          | In `FilterFields` it guards the Search fieldset, while Category is unconditional                                                                  | Category pages show “Category / All categories” with no fetched options, hide Search, and delete category query values on apply |
| Navigation collection links do not correspond to implemented routes | Static config contains `/collections/*` and `/occasions/*`; there are no matching App Router pages or configured rewrites                         | These links are not category API lookups and have no destination implementation in this repository                              |
| Standard category error codes are not promoted into `ApiError.code` | Backend uses `errorCode`; `parseApiError` checks `error.code`, `code`, then Axios transport code                                                  | The original backend code remains in `details.errorCode`; detail-page 404 handling works because it checks `status`             |
| Two category-related section labels reference missing heading IDs   | `FeaturedCategories` and `OccasionCollections` supply `aria-labelledby` but omit `SectionHeading.id`                                              | Their section accessible names are not connected to the heading elements                                                        |

No source was changed for this documentation. UI descriptions below explain the branches actually implemented, including what would display when service normalization succeeds; they are not claims that every route currently works against the backend.

### High-level flow

```mermaid
flowchart TD
  User[User] --> Home[Homepage category rows]
  User --> Listing[Categories listing]
  User --> Detail[Category detail]
  User --> Catalog[Products filters]
  Home --> Hooks[useCategories / React Query]
  Listing --> Service[categoryService]
  Detail --> Service
  Catalog --> Service
  Hooks --> Service
  Service --> Axios[Shared Axios client]
  Axios --> Nest[NestJS public Category API]
  Nest --> Repository[Category repository / Product service]
  Repository --> Mongo[(MongoDB)]
  Axios --> Normalize[Category normalization]
  Normalize --> UI[Category names, images, hierarchy and counts]
```

MongoDB is accessed by the backend, never directly by this frontend. The frontend provides no category create/update/delete forms or admin category APIs.

## 2. Folder Structure and File Inventory

### Feature files

```text
src/
  app/
    categories/
      page.tsx
      loading.tsx
      error.tsx
      [slug]/
        page.tsx
        loading.tsx
        error.tsx
        not-found.tsx
    products/page.tsx
    page.tsx
  components/
    category/
      CategoryCard.tsx
      index.ts
    home/
      CategoryCards/CategoryCards.tsx
      FeaturedCategories/FeaturedCategories.tsx
      OccasionCollections/OccasionCollections.tsx
      Hero/Hero.tsx
      PersonalizedBanner/PersonalizedBanner.tsx
    product/
      ProductListing/
        ProductFilters.tsx
        SortSelect.tsx
        CatalogPagination.tsx
        ProductGrid.tsx
      ProductInfo/ProductInfo.tsx
  hooks/
    category/
      useCategories.ts
      useCategory.ts
      useCategoryChildren.ts
      useCategoryProducts.ts
      useCategoryTree.ts
      index.ts
    useAppInitialization.ts
  services/category/
    category.service.ts
    index.ts
  types/category.ts
  lib/
    queryKeys.ts
    catalog-query.ts
public/images/utils/no-image.jpg
```

| File                                                              | Responsibility and dependencies                                                              | Importing page or consumer                   |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | -------------------------------------------- |
| `src/app/page.tsx`                                                | Composes the homepage, including both category rows and promotional links                    | App Router `/`                               |
| `src/app/categories/page.tsx`                                     | Request-time server fetch of the tree; renders root collection cards and listing empty state | App Router `/categories`                     |
| `src/app/categories/loading.tsx`                                  | Listing route skeleton; local `CategorySkeleton` helper                                      | App Router loading convention                |
| `src/app/categories/error.tsx`                                    | Client error boundary, logging, reset button, home link                                      | App Router error convention                  |
| `src/app/categories/[slug]/page.tsx`                              | Slug lookup, metadata, children, product queries, filters, pagination                        | App Router dynamic category route            |
| `src/app/categories/[slug]/loading.tsx`                           | Hero, children, filters and product skeletons                                                | Dynamic route loading convention             |
| `src/app/categories/[slug]/error.tsx`                             | Client error boundary and reset button                                                       | Dynamic route error convention               |
| `src/app/categories/[slug]/not-found.tsx`                         | Missing collection message and link to all categories                                        | `notFound()` from detail lookup              |
| `src/app/products/page.tsx`                                       | Fetches products and categories in parallel; passes categories into filter controls          | App Router `/products`                       |
| `src/components/category/CategoryCard.tsx`                        | Tree-node card: image, name, count, description, children and grandchildren                  | Categories listing                           |
| `src/components/category/index.ts`                                | Exports `CategoryCard`                                                                       | Categories listing                           |
| `src/components/home/CategoryCards/CategoryCards.tsx`             | Client root-category carousel, local skeleton, retry and empty branches                      | FeaturedCategories and OccasionCollections   |
| `src/components/home/FeaturedCategories/FeaturedCategories.tsx`   | Homepage collection heading and CategoryCards                                                | Homepage via home barrel                     |
| `src/components/home/OccasionCollections/OccasionCollections.tsx` | Occasion-themed heading using the same CategoryCards                                         | Homepage via home barrel                     |
| `src/components/home/Hero/Hero.tsx`                               | Static personalisation category query link; no category fetch                                | Homepage                                     |
| `src/components/home/PersonalizedBanner/PersonalizedBanner.tsx`   | Static personalisation category query link; no category fetch                                | Homepage                                     |
| `src/hooks/category/useCategories.ts`                             | List query wrapper                                                                           | CategoryCards                                |
| `src/hooks/category/useCategory.ts`                               | Slug-detail query wrapper                                                                    | Exported; no mounted caller found            |
| `src/hooks/category/useCategoryChildren.ts`                       | Children query wrapper                                                                       | Exported; no mounted caller found            |
| `src/hooks/category/useCategoryProducts.ts`                       | Category-products query wrapper                                                              | Exported; no mounted caller found            |
| `src/hooks/category/useCategoryTree.ts`                           | Tree query wrapper                                                                           | Exported; no mounted caller found            |
| `src/hooks/category/index.ts`                                     | Exports all five hooks                                                                       | CategoryCards; `src/hooks/index.ts`          |
| `src/hooks/useAppInitialization.ts`                               | Health check, then list/tree/category-independent product prefetch                           | QueryProvider on every page                  |
| `src/services/category/category.service.ts`                       | Five GET methods, three private normalization helpers, query interface                       | Hooks, initialization, three server pages    |
| `src/services/category/index.ts`                                  | Exports service and CategoryProductParams                                                    | All category service consumers               |
| `src/types/category.ts`                                           | Six category/image/SEO/tree/backend interfaces                                               | Service, hooks, CategoryCard, ProductFilters |
| `src/lib/queryKeys.ts`                                            | Query keys for category list, tree, detail, children, products                               | Hooks and initialization                     |
| `src/lib/catalog-query.ts`                                        | Category-detail product query parsing, exported page size, private parsing helpers           | Dynamic category page                        |
| `public/images/utils/no-image.jpg`                                | Existing fallback asset for missing homepage category images                                 | CategoryCards                                |

### Shared dependencies and indirect category surfaces

| File(s)                                                                                        | Category relevance                                                                                            |
| ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `src/app/layout.tsx`                                                                           | Wraps every route with AppProviders, Header, Footer; global metadata title template                           |
| `src/providers/app-providers.tsx`, `src/providers/QueryProvider.tsx`, `src/providers/index.ts` | Provider setup, client query cache, initialization and development query devtools                             |
| `src/services/api/api.ts`, `endpoints.ts`, `errors.ts`, `types.ts`, `index.ts`                 | Axios singleton, five category paths, error class/parser, envelope and signal types, exports                  |
| `src/config/env.ts`, `src/config/index.ts`, `.env`                                             | Base URL/timeout configuration and public config exports                                                      |
| `src/config/navigation.ts`                                                                     | Static category and collection links; exported navigation types                                               |
| `src/components/layouts/Header/Header.tsx`, `DesktopHeader.tsx`, `MobileHeader.tsx`            | Header variant selection; navigation entry points                                                             |
| `src/components/layouts/Navigation/Navigation.tsx`                                             | Desktop static categories entry and active-route styling                                                      |
| `src/components/layouts/MegaMenu/MegaMenu.tsx`                                                 | Static grouped collection links and “Explore all Categories”                                                  |
| `src/components/layouts/MobileMenu/MobileMenu.tsx`                                             | Static categories submenu, “View all Categories”, local open/close state                                      |
| `src/components/layouts/Footer/Footer.tsx`                                                     | Static footer collection links; no category API request                                                       |
| `src/components/home/SectionHeading.tsx`                                                       | Shared title, eyebrow and copy; optional heading ID                                                           |
| `src/components/home/index.ts`                                                                 | Exports category-related home compositions                                                                    |
| `src/components/product/ProductListing/ProductFilters.tsx`                                     | Category radio options and URL-driven filters; exported CatalogFilterValues, private FilterFields/FilterRadio |
| `src/components/product/ProductListing/SortSelect.tsx`                                         | Category-preserving URL sort changes                                                                          |
| `src/components/product/ProductListing/CatalogPagination.tsx`                                  | Category-preserving page links; CatalogSearchParams and private first/pageHref helpers                        |
| `src/components/product/ProductListing/ProductGrid.tsx`                                        | Product cards and empty-state clear link used by category detail                                              |
| `src/components/home/ProductShelf/ProductCard.tsx`                                             | Existing shared product card used for category results                                                        |
| `src/components/product/ProductInfo/ProductInfo.tsx`                                           | Displays `product.category` as raw text on product detail                                                     |
| `src/components/product/ProductGallery/ProductHero.tsx`, `src/app/products/[slug]/page.tsx`    | Pass the product to ProductInfo; no category lookup to resolve its ID                                         |
| `src/services/product/product.service.ts`, `src/types/product.ts`                              | General product list accepts a category filter; Product.category is a string                                  |
| `src/types/pagination.ts`                                                                      | Product array plus pagination metadata for category-product responses                                         |
| `src/types/api.ts`                                                                             | Separate envelope/error payload interfaces; not the category service's imported ApiResponse                   |
| `src/types/index.ts`, `src/services/index.ts`, `src/hooks/index.ts`, `src/components/index.ts` | Public barrel exports reaching category types/services/hooks/components                                       |
| `src/components/product/ProductListing/index.ts`, `src/components/product/index.ts`            | Export product controls used by category detail and catalog                                                   |
| `src/lib/index.ts`, `src/services/queries/query-keys.ts`, `src/services/queries/index.ts`      | Query-key exports; queries/query-keys re-exports the same lib keys, not a second cache                        |
| `src/store/store.ts`                                                                           | Confirms the absence of a category Redux reducer                                                              |
| `src/lib/firebase/auth.ts`, `src/lib/firebase/client.ts`                                       | Optional browser token attachment on shared API requests                                                      |
| `src/app/products/loading.tsx`, `src/app/products/error.tsx`                                   | Whole-catalog loading/error UI for filtered product requests                                                  |
| `src/app/search/page.tsx`, `src/components/layouts/Search/Search.tsx`                          | Audited search surfaces: product search only, no category API/filter                                          |
| `src/app/globals.css`, `src/app/theme.css`, `next.config.ts`                                   | Tailwind theme, shared containers/animations/reduced motion, image host configuration                         |
| `package.json`, `tsconfig.json`                                                                | Installed stack, commands, strict types and `@/* → ./src/*` alias                                             |

There are no category-specific stylesheets, category mutation hooks, category slices, category API Route Handlers, category localStorage persistence, or category admin pages.

## 3. Category Feature Architecture

### Server and Client Components

| Surface                            | Boundary                                                          | Data ownership                                    |
| ---------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------- |
| Home and category section wrappers | Server Components by default                                      | Static composition                                |
| CategoryCards                      | Explicit `"use client"`                                           | React Query category-list result                  |
| CategoriesPage                     | Async Server Component                                            | Direct tree service response                      |
| CategoryPage and generateMetadata  | Server                                                            | Direct detail/children/products service responses |
| CategoryCard                       | No explicit client directive; server-rendered by its current page | Props only                                        |
| ProductsPage                       | Async Server Component                                            | Product/category responses, parsed URL            |
| ProductFilters and SortSelect      | Explicit Client Components                                        | Local form state and App Router navigation        |
| Category route error files         | Explicit Client Components                                        | Framework error props and reset callbacks         |
| CatalogPagination/ProductGrid      | Server-compatible components                                      | Props and links                                   |

The category listing calls `await connection()` before fetching, explicitly excluding subsequent work from prerendering. Dynamic detail and products pages await promised route/search parameters. No category page uses a custom `Suspense` boundary; route `loading.tsx` files provide framework loading UI. Query-driven homepage rows branch on loading/error state instead of suspending.

```mermaid
flowchart LR
  Layout[RootLayout] --> Providers[AppProviders]
  Providers --> Query[QueryProvider]
  Query --> Init[useAppInitialization]
  Init --> Health[GET /health]
  Health --> Prefetch[List and tree query prefetch]
  Query --> HomeRows[Two CategoryCards instances]
  HomeRows --> ListCache["React Query: categories"]
  Prefetch --> ListCache
  Prefetch --> TreeCache["React Query: categories/tree"]
  ServerPages[Category and products server pages] --> Direct[Direct categoryService calls]
  Direct --> API[Axios / backend]
  ListCache --> API
  TreeCache --> API
```

There is no dehydrate/HydrationBoundary bridge from the category server pages to the browser query cache. Server requests and browser prefetch are separate flows and can fetch the same endpoint independently.

## 4. Complete API Usage Audit

All category network calls are centralized in `category.service.ts`. No component issues its own raw category Axios/fetch request.

| API                              | Service method               | Direct call sites / exported hook                                                     | Trigger and result                                                                                                               |
| -------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `GET /categories`                | `getCategories`              | `useCategories` → two homepage CategoryCards; initialization prefetch; ProductsPage   | Client hook mount/manual retry/reconnect; successful health check; server catalog request. Root rows or all-level filter options |
| `GET /categories/tree`           | `getCategoryTree`            | CategoriesPage; initialization prefetch; exported useCategoryTree                     | Category-list route request; health-success prefetch. Root tree cards on the server; browser cache warm-up                       |
| `GET /categories/:slug`          | `getCategoryBySlug`          | Detail page's cached getCategory/loadCategory; generateMetadata; exported useCategory | Detail render/metadata lookup. Category header, count and metadata                                                               |
| `GET /categories/:slug/children` | `getCategoryChildren`        | CategoryPage; exported useCategoryChildren                                            | After detail lookup succeeds. Direct-child links under “Explore within”                                                          |
| `GET /categories/:slug/products` | `getCategoryProducts`        | CategoryPage; exported useCategoryProducts                                            | After detail lookup succeeds; on filter/sort/page navigation. ProductGrid and pagination                                         |
| `GET /products?category=<id>`    | `productService.getProducts` | ProductsPage after parseQuery                                                         | Catalog navigation with category filter. Filtered products; this is a Product API, not a Category API                            |
| `GET /health`                    | Shared apiClient directly    | useAppInitialization                                                                  | Provider initialization; gates background prefetch only                                                                          |

The four hooks other than useCategories are implemented and exported but have no current component callers. Tree prefetch calls the service directly, not useCategoryTree.

The backend supports optional `level` on list/tree routes, but frontend getCategories/getCategoryTree accept only RequestOptions and never send it. Homepage root filtering is performed after retrieving all categories.

The inspected backend also has `GET /categories/:slug/descendants` and `GET /categories/:slug/details`. The frontend has no endpoint constants, service methods, hooks, or screen consumers for these routes. There are no category POST/PATCH/PUT/DELETE calls in this frontend.

## 5. Category Service Documentation

Source: `src/services/category/category.service.ts`. Every method accepts optional RequestOptions containing an AbortSignal; none catches failures locally.

### Return shape distinction

The first four methods remove Axios's outer response wrapper and return a Promise of the application's ApiResponse envelope. Category products preserves the AxiosResponse. This distinction determines every consumer's data access.

| Method signature                                       | Endpoint                | Promise result                                           | Consumer extraction                                               |
| ------------------------------------------------------ | ----------------------- | -------------------------------------------------------- | ----------------------------------------------------------------- |
| `getCategories(options = {})`                          | CATEGORIES              | `ApiResponse<Category[]>`                                | `response.data`                                                   |
| `getCategoryBySlug(slug, options = {})`                | CATEGORY_BY_SLUG(slug)  | `ApiResponse<Category>`                                  | `response.data`                                                   |
| `getCategoryTree(options = {})`                        | CATEGORY_TREE           | `ApiResponse<CategoryTreeNode[]>`                        | `response.data`                                                   |
| `getCategoryChildren(slug, options = {})`              | CATEGORY_CHILDREN(slug) | `ApiResponse<Category[]>`                                | `response.data`                                                   |
| `getCategoryProducts(slug, params = {}, options = {})` | CATEGORY_PRODUCTS(slug) | `AxiosResponse<ApiResponse<PaginatedResponse<Product>>>` | `response.data.data.products` and `response.data.data.pagination` |

### getCategories

Fetches the complete public flat list, passes the signal into Axios, then maps every record through normalizeCategory and preserves envelope properties via object spread.

Actual normalization portion:

```ts
.then(({ data }): ApiResponse<Category[]> => ({
  ...data,
  data: data.data.map(normalizeCategory),
}));
```

The service does not filter by level, paginate category records, sort the results, or mark featured categories. Homepage CategoryCards applies level filtering; backend list sorting is retained.

### getCategoryBySlug

Encodes the slug through the centralized endpoint function, fetches one record, and normalizes it. No empty-slug guard exists in the service; the unused client hook supplies one. Server detail lookup lowercases the slug in the backend, not here.

### getCategoryTree

Maps each root through normalizeCategoryTree. Intended output has recursively normalized IDs and child nodes. The normalizer requires a children array at every tree level, including leaves. It performs no cycle detection or depth limit.

### getCategoryChildren

Fetches direct children of an existing category and normalizes each result. An empty backend list returns successfully because there are no records to normalize. The backend validates the parent slug and returns 404 if the parent does not exist.

### getCategoryProducts

Sends ProductParams directly as query parameters, preserving AxiosResponse. It does not normalize Category or Product records and therefore does not itself require ancestors. The current detail page reaches this method only after a category lookup succeeds.

### CategoryProductParams

| Property  | Type                                               | Meaning and current page usage                                   |
| --------- | -------------------------------------------------- | ---------------------------------------------------------------- |
| page      | number, optional                                   | Page number; parsed floor/clamp with minimum 1                   |
| limit     | number, optional                                   | Page size; category page sends 24                                |
| search    | string, optional                                   | Product search inside the category hierarchy; URLs can supply it |
| sort      | newest / price_asc / price_desc / rating, optional | Sort; page defaults to newest                                    |
| minPrice  | number, optional                                   | Nonnegative lower bound                                          |
| maxPrice  | number, optional                                   | Nonnegative upper bound                                          |
| rating    | number, optional                                   | Page accepts 1–5; radio UI offers 4+, 3+, 2+, 1+                 |
| available | boolean, optional                                  | Page sends true for in-stock filter; omits false                 |

This interface intentionally has no category property: category identity is in the slug path. TypeScript annotations do not perform runtime validation.

### Private helpers

| Helper                                                                     | Internal behavior                                                                               | Edge cases                                                                                                   |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| serializeIdentifier(value: unknown): string                                | Nullish → ""; otherwise String(value); "[object Object]" → ""; catches conversion failures → "" | Does not validate MongoDB IDs or read an object's _id/$oid property                                          |
| normalizeCategory(category: BackendCategory): Category                     | Removes _id, parent, ancestors; spreads remaining fields; sets id, parentId and ancestorIds     | Undefined ancestors throws at .map; null parent produces null; invalid ancestor conversions are filtered out |
| normalizeCategoryTree(category: BackendCategoryTreeNode): CategoryTreeNode | Removes children; normalizes node; recursively maps children                                    | Missing children throws; cycles can recurse indefinitely; the inspected backend lacks ancestors              |

Actual helper:

```ts
function normalizeCategory(category: BackendCategory): Category {
  const { _id, parent, ancestors, ...fields } = category;
  return {
    ...fields,
    id: serializeIdentifier(_id),
    parentId: parent == null ? null : serializeIdentifier(parent),
    ancestorIds: ancestors.map(serializeIdentifier).filter(Boolean),
  };
}
```

These helpers are private implementation details, not exported utility APIs. Normalization failures happen in a Promise continuation **after** Axios's response interceptors, so they are plain exceptions rather than parsed ApiError instances.

## 6. Axios Integration

Source: `src/services/api/api.ts`, exported through `src/services/api/index.ts`.

```ts
export const api = axios.create({
  baseURL: env.apiUrl,
  timeout: env.apiTimeoutMs,
  withCredentials: true,
  headers: {
    Accept: "application/json",
    "Content-Type": "application/json",
  },
});
```

The exported apiClient is the same api singleton, not a separate Axios instance. Successful responses pass through unchanged.

| Setting/helper             | Actual behavior                                                                                                                 |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| NEXT_PUBLIC_API_URL        | Required, trimmed, one trailing slash removed; missing value throws during config module evaluation                             |
| Current .env value         | https://server-w0he.onrender.com                                                                                                |
| .env.local                 | Not present in the audited workspace                                                                                            |
| NEXT_PUBLIC_API_TIMEOUT_MS | Positive finite number; otherwise 15,000 ms                                                                                     |
| attachAccessToken          | Browser dynamically imports Firebase auth and obtains optional ID token; attaches Authorization: Bearer token if present        |
| Server requests            | Token attachment returns null; no browser token or incoming user cookie is forwarded by this helper                             |
| logDevelopmentRequest      | Logs method and full Axios URI in development                                                                                   |
| handleResponse             | Returns AxiosResponse unchanged                                                                                                 |
| handleResponseError        | Converts transport/server failure with parseApiError, invokes no-op unauthorized handler for 401, then rejects                  |
| handleUnauthorized         | Placeholder; no logout or category redirect behavior                                                                            |
| Credentials                | Browser requests include credentials according to Axios/browser rules; backend must allow exact frontend origin and credentials |
| Cancellation               | Hook query functions forward React Query's signal; direct server pages currently pass no signal                                 |

Request interceptors are registered as logging then token attachment; Axios executes request interceptors in reverse registration order, so token attachment precedes logging.

Next.js loads the root .env family; public values are bundled through direct process.env.NEXT_PUBLIC_* references. Change the API URL through configuration and restart development or rebuild the deployed frontend; adding hardcoded URLs in category components would bypass the existing service flow.

## 7. TypeScript Types and Backend Mapping

Source: `src/types/category.ts`, exported via `src/types/index.ts`.

### Category

| Property     | Frontend type  | Optional? | Usage                                                                                |
| ------------ | -------------- | --------- | ------------------------------------------------------------------------------------ |
| id           | string         | No        | React keys, catalog category radio values                                            |
| name         | string         | No        | Row/card/link labels, heading, fallback initials, image alt, metadata fallback       |
| slug         | string         | No        | Category route links and homepage catalog-query links                                |
| description  | string         | Yes       | Listing cards, detail paragraph, metadata description fallback                       |
| image        | CategoryImage  | Yes       | Category imagery                                                                     |
| seo          | CategorySeo    | No        | Detail metadata                                                                      |
| parentId     | string or null | No        | Normalized parent reference; not rendered                                            |
| ancestorIds  | string[]       | No        | Declared normalized ancestry; not rendered; source backend does not supply its input |
| level        | number         | No        | Homepage root filter using exact level === 0                                         |
| productCount | number         | No        | Collection-card count and detail header count                                        |
| createdAt    | string         | No        | Passed through; not displayed                                                        |
| updatedAt    | string         | No        | Passed through; not displayed                                                        |

No frontend categoryId, isFeatured, status or isActive properties are declared. The backend uses _id and internal isActive, excludes isActive from its public projection, and has no categoryId/isFeatured/status fields in this module.

### Nested and backend types

| Exported interface      | Properties / relationship                                                                                            | Consumers                                    |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| CategoryImage           | url: string                                                                                                          | Category.image and category image rendering  |
| CategorySeo             | title?: string; description?: string; keywords: string[]                                                             | Category.seo and generateMetadata            |
| BackendCategory         | Omit<Category, "id" or "parentId" or "ancestorIds"> plus _id: unknown, parent: unknown or null, ancestors: unknown[] | Service Axios generics and normalizeCategory |
| BackendCategoryTreeNode | BackendCategory plus children: BackendCategoryTreeNode[]                                                             | Recursive backend tree normalization         |
| CategoryTreeNode        | Category plus children: CategoryTreeNode[]                                                                           | Tree hooks and CategoryCard                  |

BackendCategory is a frontend expectation, not an imported NestJS DTO. It currently diverges from the actual backend: parent is optional there, ancestors is absent, and normal flat records contain children IDs that the frontend Category type does not declare. normalizeCategory preserves such extra fields through rest/spread; TypeScript does not remove them at runtime.

### Shared response and UI types

| Type/export                            | Source                              | Purpose                                                                                 |
| -------------------------------------- | ----------------------------------- | --------------------------------------------------------------------------------------- |
| ApiResponse<TData, TMeta = unknown>    | services/api/types.ts               | success: true, timestamp, data, optional message and meta; category service's envelope  |
| RequestOptions                         | services/api/types.ts               | Optional signal?: AbortSignal                                                           |
| ApiErrorPayload                        | services/api/types.ts               | Optional success/message/error/code/statusCode plus unknown extra fields                |
| ApiError class                         | services/api/errors.ts              | Error subclass with status, code, details, isCanceled, cause                            |
| ApiResponse<T>, ApiError interface     | types/api.ts                        | Separate public payload types; do not confuse ApiError interface with the runtime class |
| Pagination                             | types/pagination.ts                 | page, limit, total, totalPages, all numbers                                             |
| PaginatedResponse<T>                   | types/pagination.ts                 | products: T[], pagination: Pagination                                                   |
| Product                                | types/product.ts                    | Category-specific product results use the existing product contract                     |
| CatalogFilterValues                    | ProductFilters.tsx                  | search/category/rating/minPrice/maxPrice strings; available boolean                     |
| CatalogSearchParams                    | CatalogPagination.tsx               | Record<string, string or string[] or undefined>                                         |
| CategoryPageProps                      | categories/[slug]/page.tsx, private | Promised slug params and search params                                                  |
| NavigationChild/Group/Item             | config/navigation.ts                | Static label/href, group title/links, optional groups                                   |
| Category hook response/options aliases | Individual hook files, private      | Response-specific UseQueryOptions excluding queryKey and queryFn                        |

Response aliases are CategoriesResponse, CategoryResponse, CategoryChildrenResponse, CategoryTreeResponse and CategoryProductsResponse. Products uses Awaited<ReturnType<typeof categoryService.getCategoryProducts>> to retain AxiosResponse; the other aliases use ApiResponse<Category/Category[]/CategoryTreeNode[]>.

### Intended ID transformation

```text
backend _id        -> frontend id
backend parent     -> frontend parentId
expected ancestors -> frontend ancestorIds
tree children      -> recursively normalized children
all other fields   -> passed through unchanged
```

Against the inspected backend, the third input is absent. Do not treat the intended map as evidence of a compatible runtime payload.

## 8. Redux and React Query Integration

Redux reducers in `src/store/store.ts` are auth, cart, wishlist, preferences, checkoutDraft and ui. There is no category slice, action, reducer, selector, thunk, mutation state or category persistence key.

Categories use:

- React Query for the mounted homepage list and background list/tree prefetch.
- Direct service calls for server category pages and catalog filter options.
- Component-local state for ProductFilters and static MobileMenu navigation.
- URL search parameters for selected category/filter/sort/page state.

### Query keys

| Exported categories method | Value                                     |
| -------------------------- | ----------------------------------------- |
| all()                      | ["categories"]                            |
| tree()                     | ["categories", "tree"]                    |
| detail(slug)               | ["categories", "detail", slug]            |
| children(slug)             | ["categories", "children", slug]          |
| products(slug, filters)    | ["categories", "products", slug, filters] |

`queryKeys` exports application/products/categories together. `services/queries/query-keys.ts` re-exports lib/queryKeys.

### Every category hook

| Hook                | Parameters                      | Result/cache and enable behavior                                       | Mounted usage               |
| ------------------- | ------------------------------- | ---------------------------------------------------------------------- | --------------------------- |
| useCategories       | options = {}                    | List envelope, all() key; enabled can come from options                | Two CategoryCards instances |
| useCategory         | slug, options = {}              | Detail envelope; enabled = Boolean(slug) and (options.enabled ?? true) | None                        |
| useCategoryChildren | slug, options = {}              | Children envelope; same slug guard                                     | None                        |
| useCategoryProducts | slug, params = {}, options = {} | Axios product response; products(slug, params) key; same slug guard    | None                        |
| useCategoryTree     | options = {}                    | Tree envelope, tree() key; enabled can come from options               | None                        |

Each hook spreads options first, then fixes queryKey and queryFn. Callers cannot replace those two fields through its declared options type. Slug-based hooks override enabled with the combined guard. All forward query cancellation into the service.

### QueryProvider defaults

| Option               | Value                           | Practical implication                                                       |
| -------------------- | ------------------------------- | --------------------------------------------------------------------------- |
| staleTime            | 60,000 ms                       | Data considered fresh for one minute                                        |
| gcTime               | 300,000 ms                      | Inactive cache retention five minutes                                       |
| retry                | 2                               | Initial attempt plus up to two retries                                      |
| refetchOnMount       | false                           | Existing cached queries do not refresh just because another observer mounts |
| refetchOnReconnect   | true                            | Reconnect can refetch according to query freshness                          |
| refetchOnWindowFocus | false                           | Window focus does not trigger refresh                                       |
| throwOnError         | false                           | Query failures are exposed as state instead of thrown to the route          |
| QueryCache.onError   | Development console log         | Errors appear with "[TanStack Query] Query failed:"                         |
| Mutation defaults    | retry false, throwOnError false | No category mutations currently use them                                    |

A QueryClient is created with useState for each QueryProvider instance. Both homepage rows share the same list key, cached data and in-flight query; their level filtering runs separately.

### Initialization helpers

`useAppInitialization` exports AppInitializationState with isInitializing, isInitialized and error. Private BackendHealth describes the health response; startedRef suppresses repeated starts; initialize is an inner async helper; isMounted suppresses state updates after cleanup.

Flow: fetch health through fetchQuery → Promise.all of category list/tree and product prefetch → update initialization state. InitializedQueryContent calls the hook but ignores its result and always renders children. A failed health request therefore skips background prefetch, **not** homepage hook fetching or server page fetching.

prefetchQuery does not propagate ordinary query failures like fetchQuery, so an initialized flag is not proof that category normalization or tree loading succeeded. The startedRef/isMounted combination also means an effect cleanup followed by a repeated setup can leave initialization state stale; no rendered Category screen consumes that state.

## 9. Component Documentation

### FeaturedCategories

Server-compatible homepage wrapper. Renders eyebrow “Shop by collection”, title “A thoughtful gift starts here.”, copy about keepsakes/hampers, and CategoryCards. It has no props, fetch, featured-category filtering or badge. “Featured” is a component name; no isFeatured Category field/API is used.

### OccasionCollections

Server-compatible homepage wrapper with muted section background. Renders “Shop the moment”, “Every occasion, made more meaningful.” and CategoryCards again. A source TODO explicitly requests an occasion-specific endpoint/flag if occasions need different data. Today this row shows the same root categories as FeaturedCategories, in backend list order.

Both wrappers reference heading IDs through aria-labelledby without assigning the matching SectionHeading.id.

### CategoryCards and CategorySkeleton

Client component with no props. Reads useCategories; branches loading → error → root-filtered empty → circular-link list.

```ts
const categories = (query.data?.data ?? []).filter(
  (category) => category.level === 0,
);
```

The root check uses level, not parentId. There is no numeric coercion: level: "0" does not match 0. It does not limit records, sort them, deduplicate slugs, or choose featured records.

Each root renders:

- Link to `/products?category=<encoded slug>`; accessible label “Shop the <name> collection”.
- Circular image, alt “<name> collection”, lazy loading and fixed responsive sizes.
- Two-line clamped name.
- No description, count, child links, SEO text or featured badge.

Missing image/nullish URL uses `/images/utils/no-image.jpg`. The nullish fallback does not replace an empty string, and there is no image onError handler.

CategorySkeleton is private to this file. It renders eight circular placeholders with name bars, role=status, “Loading collections” accessible label, hidden decorative list and “Loading collections...” screen-reader text. Error has “Collections could not be loaded.” and a refetch button; empty has “No collections are available yet.”

### CategoryCard

Props: category: CategoryTreeNode; priority?: boolean, default false. Uses props only, not a hook.

| Rendered item      | Actual behavior                                                       |
| ------------------ | --------------------------------------------------------------------- |
| Main link          | /categories/<slug>; wraps image and summary                           |
| Image              | 4:3, rounded corners, next/image fill; priority passed from page      |
| No image           | Gradient with decorative first letter of category.name and line motif |
| Arrow              | Surface-colored circular icon; slight upward/right hover movement     |
| Name               | h2, responsive 2xl/3xl typography                                     |
| Count              | Only Number.isFinite(productCount); singular at 1, otherwise Products |
| Description        | If truthy, two-line clamp; otherwise “Explore the collection”         |
| Children           | When children.length > 0, “Within this collection”, pill links        |
| Grandchildren      | Smaller underlined links from each child's children                   |
| Deeper descendants | Not rendered; the component is not recursively composed               |

The card accesses children arrays without fallback. Malformed tree data can throw. The listing passes priority=true to the first three root cards.

### ProductFilters, FilterFields and FilterRadio

ProductFilters props are categories?: Category[] (default []), initialValues: CatalogFilterValues, showCategory?: boolean (default true). Uses local useState, useId, dialogRef, useRouter/usePathname/useSearchParams.

FilterFields renders search, category, rating, availability and price controls. Private update(key, value) constructs a new values object and calls onChange. FilterRadio wraps a native radio input in a clickable label.

**Current showCategory behavior:** only Search is conditional; Category is always present. This matters on category pages: no categories prop is supplied and showCategory=false, so Search is absent, “All categories” remains visible, and no actual category options exist.

On the catalog, category options include every returned level and use normalized category.id for values/checked state. No tree indentation, category image, product count, featured indicator or client-side product filtering is provided.

Private apply prevents native submit, copies current URL parameters, updates/removes known filter keys, trims search, deletes page, closes the modal and router.pushes the current pathname with scroll=false. It clears category whenever showCategory=false.

Private clear closes the modal, resets all local fields, and navigates to bare pathname, removing sort/search and any other query keys as well. Both pages key ProductFilters by JSON.stringify(filters), remounting local values when parsed filters change.

### SortSelect, CatalogPagination and ProductGrid

| Component/helper                                          | Category-related behavior                                                                                                                                             |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SortSelect(value: ProductSort)                            | Native select with Newest, Price: low to high, Price: high to low, Highest rated. Copies current query, preserves category/filters, removes page. Newest removes sort |
| CatalogPagination({ pagination, basePath, searchParams }) | Hidden for <=1 total page. Shows first/last/current-adjacent pages and gaps; previous/next disabled via aria/CSS at bounds                                            |
| CatalogPagination private first                           | Uses first item of repeated search parameter                                                                                                                          |
| CatalogPagination private pageHref                        | Copies nonempty raw parameters except page, including category; omits page=1                                                                                          |
| ProductGrid({ products, clearHref="/products" })          | Uses shared ProductCard; empty results offer Clear filters to clearHref                                                                                               |
| ProductCard                                               | Existing product image/hover image, name/detail link, effective price, availability, optional label/rating/wishlist. Does not display a resolved category name        |

Category detail sets clearHref to the category base path, preserving the selected collection when filters are cleared. ProductGrid prioritizes the first four product images.

### ProductInfo category label

ProductInfo displays `{product.category}` as small uppercase-styled text. ProductHero passes the fetched Product to it. No getCategoryBySlug/getCategories request joins the product's category ID to a display name. With the backend's ID string this renders the raw ID; it is not a category navigation link.

### Static navigation component props

Navigation reads no props and consumes navigationItems. MegaMenu takes item: NavigationItem. MobileMenu takes open: boolean/onClose callback, uses local selectedItem/submenu state, and consumes the same static config. Header takes optional announcement configuration; category data is not part of its props. Footer consumes footerNavigation.

No screenshots were captured as part of this source documentation. Sections 11 and 17 describe the actual JSX and CSS; route/file references are the available visual evidence.

## 10. Page-by-Page Category Usage

| Page/surface                             | Calls and loading timing                                                       | Category information                                                           | Loading/error/empty                                                                                                |
| ---------------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| /                                        | Two useCategories observers; background initialization                         | Root images/names twice; static personalisation links                          | Local skeleton/retry/empty per row; normalization issue currently blocks nonempty category data                    |
| /categories                              | Server getCategoryTree after connection()                                      | Root cards, children/grandchildren, root collection count                      | Route skeleton; route error/reset/home; empty collections message                                                  |
| /categories/[slug]                       | Server slug lookup, then children/products in parallel; metadata shares lookup | Image/name/description, child links, stored productCount, product listing, SEO | Route skeleton; detail error/reset; slug 404 not-found; absent children omitted; empty products show Clear filters |
| /products                                | Server products/categories in parallel                                         | All-level category radio options; selected category in URL                     | Route skeleton; category errors swallowed into []; product failures route error; product empty state               |
| /products/[slug]                         | Product API only                                                               | Raw product.category text in ProductInfo                                       | Existing product-route state; no Category API lookup                                                               |
| Header/mobile menu/footer on every route | Static config, no category service call                                        | “Categories” entry, fixed collection labels                                    | No category-specific loading/error state                                                                           |
| Other routes including /search           | No page-specific category service call                                         | No category search results/filter                                              | Shared provider can still prefetch categories globally                                                             |

Shared initialization runs on routes including auth/profile/cart/wishlist/about/contact/careers/policies even when their page content uses no category data. This is a global provider effect, not a page-specific category feature.

### CategoriesPage helpers and rendering order

The default export awaits connection, gets the tree, reads response.data, and renders breadcrumb Home / Categories, introductory header, then categories.length branch. “N collections” counts root nodes returned by tree, not every nested category or every product. There is no category-list pagination or search control.

Empty text: “Collections are taking shape” and “There are no active categories to explore right now. Please check back soon.” Return home links to /.

### CategoryPage helpers and rendering order

| Function                                  | Role and error behavior                                                                                                         |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| getCategory, module-private cache wrapper | Calls getCategoryBySlug and returns envelope.data; React cache shares lookup with metadata within rendering scope               |
| loadCategory, private                     | Calls getCategory; ApiError.status === 404 calls notFound(); otherwise rethrows                                                 |
| generateMetadata, exported                | Awaits promised slug; SEO values; catches all failures and returns generic title                                                |
| CategoryPage, default export              | Awaits params/searchParams together; loads category; parses product query; gets children/products together; renders all content |

The product/children requests are not issued if initial category normalization fails. A children normalization failure rejects Promise.all and prevents the whole detail page from rendering even if the products request succeeds.

Category breadcrumb is Home / Categories / current name; it does not reconstruct a full ancestor trail. The hero includes “The collection” and “Shop the collection” linking to #products. “Explore within” shows direct children only. The products header says “Shop <category name>”.

Detail count comes from category.productCount, not the currently filtered product response pagination.total. Therefore displayed count can differ from matching results or include a stale persisted value.

### SEO metadata

| Metadata property                           | Source/fallback                                   |
| ------------------------------------------- | ------------------------------------------------- |
| title                                       | category.seo.title                                |     | category.name        |
| description                                 | category.seo.description                          |     | category.description |
| keywords                                    | category.seo.keywords directly, even empty        |
| openGraph.title/description                 | Same values as metadata                           |
| openGraph.images                            | [category.image.url] for truthy URL; otherwise [] |
| Lookup failure                              | { title: "Category \| Harsh Hasthkala" }          |
| Canonical/JSON-LD/Twitter category metadata | Not implemented                                   |

RootLayout applies title template “%s | Harsh Hasthkala”. The listing title and generic detail fallback already contain the brand, so those values may repeat it when the layout template is applied. No frontend SEO editing UI exists.

## 11. UI Rendering Behavior

### Screen content matrix

| Field                           | Homepage circles | Category listing           | Category detail            | Product filter    |
| ------------------------------- | ---------------- | -------------------------- | -------------------------- | ----------------- |
| name                            | Yes              | Yes                        | Heading and child names    | Radio label       |
| image.url                       | Circle           | 4:3 main card              | 16:10 hero                 | No                |
| slug                            | Link destination | Main/child destinations    | Request/path               | Not radio value   |
| id                              | React key        | React keys                 | Child keys                 | Radio/query value |
| description                     | No               | Clamped or fallback        | Conditional full paragraph | No                |
| productCount                    | No               | Finite numeric count       | Finite numeric count       | No                |
| children                        | No               | Children and grandchildren | Separate direct-child API  | Flat options only |
| level                           | Filters to roots | Backend tree structure     | Not shown                  | No indentation    |
| seo                             | No               | Not visibly rendered       | Document metadata          | No                |
| parentId/ancestorIds/timestamps | No               | No                         | No                         | No                |

Homepage list stays horizontal on desktop; it does not turn into a category grid. Scroll snapping, hidden scrollbars and overscroll containment support touch/mouse browsing. Name labels are clamped to two lines.

Homepage hover scales images to 1.05 only under motion-safe/hover-capable conditions. CategoryCard uses a 1.025 image scale and arrow movement. Focus rings and native links provide keyboard access. The missing heading ID references remain as described in section 1.

Missing versus broken images are different: CategoryCard/detail substitute decorative gradients when the URL is falsy; homepage substitutes a local file only for nullish URL. None swaps a failed remote request to fallback through onError.

## 12. Navigation Integration

Source of menu data is `src/config/navigation.ts`, not the Category API.

| Location                          | User interaction   | Actual destination/source                                      |
| --------------------------------- | ------------------ | -------------------------------------------------------------- |
| Desktop Categories top-level item | Click              | /categories                                                    |
| Desktop Categories dropdown       | Hover/focus within | Static “Shop by collection” group                              |
| Desktop Explore all Categories    | Click              | /categories                                                    |
| Mobile Categories row             | Click              | Opens submenu, does not immediately navigate                   |
| Mobile View all Categories        | Click              | /categories and closes menu                                    |
| Menu Frames                       | Click              | /collections/frames                                            |
| Menu Gift hampers                 | Click              | /collections/gift-hampers                                      |
| Menu Bestsellers                  | Click              | /collections/bestsellers                                       |
| Menu New arrivals                 | Click              | /collections/new-arrivals                                      |
| Footer collection links           | Click              | Static new-arrivals/bestsellers/gift-hampers /collections URLs |

Additional static groups link Personalized Gifts, Portraits, Wallet cards, Photo strips, Phone stands, Corporate Gifts and Occasions to /collections or /occasions paths. These are not generated from category slugs.

Navigation's active check is pathname === item.href or pathname.startsWith(item.href + "/"), so Categories is active on /categories and its detail routes. Desktop MegaMenu is shown by hover/focus-within CSS. Its own file has no use-client directive but is imported into Navigation's client boundary.

Header selects desktop at min-width:64rem using useSyncExternalStore/matchMedia, with a false server snapshot, then dynamically imports the appropriate header. MobileMenu is loaded after the mobile menu is first opened and remains mounted thereafter. The submenu has Back, slide transitions, focus movement, inert inactive panes, Escape/back handling and body scroll locking. Authentication affects account links, not category visibility.

## 13. Routing

| Frontend URL                             | Meaning                               | API identity                         |
| ---------------------------------------- | ------------------------------------- | ------------------------------------ |
| /categories                              | All root hierarchy cards              | No slug; GET tree                    |
| /categories/<slug>                       | One collection, children and products | Slug path                            |
| /products?category=<id>                  | General catalog filtered by category  | MongoDB ID query                     |
| /products?category=<slug>                | Homepage-generated URL                | Current mismatch; not resolved to ID |
| /products?category=personalized          | Promotional URL                       | Current mismatch                     |
| /categories/<slug>?sort=price_asc&page=2 | Category product state                | Slug path plus product query         |
| /categories/<slug>#products              | In-page products anchor               | No extra API solely for anchor       |

Endpoint builders use encodeURIComponent for slug path segments. CategoryCard/detail child links interpolate slugs directly; they rely on backend slug validation. Homepage encodes the slug query value. No frontend slug generation, duplicate-name detection, slug uniqueness handling or admin slug updates exist.

Search parameters are promised App Router props and are awaited. No category-by-ID page or service method exists. Unknown/missing category handling is a detail-route not-found UI, not an automatic slug redirect.

No /collections/[slug], /occasions, /occasions/[slug] or category admin routes exist in the scanned app tree. next.config.ts configures images only and provides no redirect/rewrite for those static menu destinations.

## 14. Search and Category Interaction

### General product catalog

ProductsPage has its own private first, positiveNumber and parseQuery helpers. It copies the first raw category value unchanged into ProductListParams.category. It does not detect whether it is a slug or ObjectId, resolve a slug, or reject invalid IDs before calling the backend.

Category filtering is server/API-side. Radio changes update local form state; Apply filters updates URL; the next ProductsPage render makes the request. The categories API merely supplies option labels/IDs.

### Category detail product query parsing

`parseCatalogQuery(raw, false)` is the only current caller of the exported lib parser. includeCategory=false suppresses raw.category in product API parameters. The collection slug determines the backend hierarchy.

| Query             | Parsing and forwarding                                           |
| ----------------- | ---------------------------------------------------------------- |
| Repeated values   | first() selects the first                                        |
| search            | Trim, slice to 100 characters, omit empty                        |
| category          | Ignored for category detail; raw in products-page parser         |
| page              | Finite nonnegative number; floor then minimum 1; fallback 1      |
| limit             | Fixed 24 from CATALOG_PAGE_SIZE on detail; PAGE_SIZE on catalog  |
| sort              | Allowlist newest, price_asc, price_desc, rating; fallback newest |
| minPrice/maxPrice | Finite nonnegative numbers; invalid/empty omitted                |
| rating            | Numeric range 1–5; invalid omitted                               |
| available         | Only exact raw "true" produces true; otherwise omitted           |

Private nonNegativeNumber supplies the lib parser's conversion; products-page positiveNumber does the same. Neither compares minPrice against maxPrice. Backend product validation rejects reversed ranges.

The backend /categories/:slug/products query omits category through OmitType(ProductQueryDto, ["category"]). Unknown parameters are forbidden by its global validation pipe; the frontend parser forwards known fields only.

### Header search and /search

Header Search uses productService through useProducts with a 300 ms debounce and no category parameter. “View all results” navigates to /search?q=<term>. SearchPage calls GET /products with search, page and limit=24 only. It does not read category, return category suggestions or offer category radio filters. The header search component's Suspense boundary is unrelated to category data fetching.

### Current detail UI limitation

The backend and parser support search within a category via ?search=..., but ProductFilters with showCategory=false hides the Search fieldset. Search can be provided in a URL; no visible category-detail search input is implemented correctly.

## 15. Loading States

| File/component                | Implementation                                                                                   |
| ----------------------------- | ------------------------------------------------------------------------------------------------ |
| Home CategorySkeleton         | Eight animated circular images/name bars; role=status and screen-reader message                  |
| categories/loading.tsx        | Breadcrumb/header placeholders, nine category card skeletons in listing grid                     |
| categories/[slug]/loading.tsx | Breadcrumb, text/image hero, four child links, desktop filter placeholders, twelve product cards |
| products/loading.tsx          | Catalog header/filter placeholders and twelve product cards                                      |
| Category hooks                | useQuery loading state; no custom suspense hook                                                  |
| Server pages                  | Route loading convention; no explicit per-child/product Suspense                                 |
| Mobile menu                   | Dynamic component load; no category-data skeleton                                                |

Skeletons can appear even when eventual data is empty or normalization rejects. A detail loader includes child placeholders regardless of whether the loaded category has children. There is no category-specific toast/spinner or explicit global initialization-blocking overlay.

Custom animate-skeleton is defined in theme.css as a 1.5-second infinite ease-in-out animation; animate-pulse is also used. Global reduced-motion CSS shortens animations/transitions and disables smooth scrolling.

## 16. Error Handling

### Transport and normalization

Axios errors become the runtime ApiError class, with status from response.status, details from response.data and isCanceled from Axios cancellation state. Message priority is nested error.message, top-level message (arrays joined with comma-space), string error, then Axios message/fallback.

Code priority is nested error.code, top-level code, then Axios error.code. The standard backend category errorCode field is not selected into ApiError.code, though retained in details.

Normalization is a later Promise step. Missing ancestors/children, malformed data arrays, absent record objects or invalid required nested values can produce plain TypeError, so error.status may be undefined and error instanceof ApiError may be false.

### User-visible behavior

| Scenario                                                         | Home rows                                                | /categories                                      | Category detail                                                      | /products                                           |
| ---------------------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------ | -------------------------------------------------------------------- | --------------------------------------------------- |
| Network/timeout/CORS                                             | Query retries, then inline error/refetch                 | Route error/reset/home                           | Route error/reset                                                    | Categories fallback []; product failure route error |
| 200 + nonempty current backend category record without ancestors | Normalizer fails → inline error                          | Normalizer fails → route error                   | Initial normalizer fails → route error; subsequent calls not started | Category options disappear due to catch             |
| Empty list/tree                                                  | “No collections are available yet.” after root filtering | “Collections are taking shape”                   | Empty children omitted                                               | Only All categories option                          |
| Successful list containing no level===0 records                  | Same homepage empty message                              | Depends on tree result                           | Not applicable                                                       | All records still options                           |
| Slug lookup ApiError status 404                                  | Not used                                                 | Not used                                         | notFound → “This collection has moved”                               | Not used                                            |
| Invalid slug/query 400                                           | Not used for list                                        | Backend optional level only; frontend sends none | Route error                                                          | Invalid category ID/product query route error       |
| Children call fails after category lookup                        | Not used                                                 | Not used                                         | Whole route fails because Promise.all rejects                        | Not used                                            |
| No products                                                      | Not shown by category rows                               | Not shown by category cards                      | ProductGrid “No products found” + Clear filters to collection        | Catalog empty + Clear filters to /products          |
| Broken remote image                                              | No automatic fallback-on-error                           | No automatic fallback-on-error                   | No automatic fallback-on-error                                       | Filter options contain no images                    |
| Missing NEXT_PUBLIC_API_URL                                      | Configuration module throws before request               | Same                                             | Same                                                                 | Same                                                |

CategoriesError logs “Category listing failed”; CategoryError logs “Category page failed”; ProductsError logs “Product listing failed”. Route reset callbacks request boundary recovery; home buttons invoke query.refetch. Error text does not expose backend details or status to shoppers.

Metadata catches all lookup errors and returns a generic title. This does not recover the actual page render. In production, server-component errors may arrive at client error boundaries with a digest/generic message; debug the server logs for the original normalization exception.

### Real backend error formats

Standard category endpoints use the global exception filter:

```json
{
  "success": false,
  "timestamp": "2026-09-16T12:00:00.000Z",
  "path": "/categories/missing-collection",
  "statusCode": 404,
  "message": "Category not found",
  "errorCode": "CATEGORY_NOT_FOUND"
}
```

The category-products route uses ProductExceptionFilter, including for a missing category:

```json
{
  "success": false,
  "timestamp": "2026-09-16T12:00:00.000Z",
  "error": {
    "code": "PRODUCT_NOT_FOUND",
    "message": "Category not found"
  }
}
```

These are source-faithful illustrative examples, not captured production responses. Standard category validation failures have statusCode=400 and message may be an array; uncaught backend failures use 500/INTERNAL_SERVER_ERROR. Product-route validation codes are VALIDATION_ERROR. No category mutation UI exists, so duplicate-slug 409 handling is not a frontend workflow.

## 17. Responsive Behavior

No breakpoint overrides were found in the theme. Tailwind default sm=40rem (640px), md=48rem (768px), lg=64rem (1024px), xl=80rem (1280px), 2xl=96rem (1536px) apply, assuming the normal 16px base conversion. Category listing also uses min-[30rem] (480px).

| Surface            | Mobile                                                | Tablet/intermediate              | Desktop                                              |
| ------------------ | ----------------------------------------------------- | -------------------------------- | ---------------------------------------------------- |
| Home circles       | 96px image/item, 16px gap; horizontal snapping row    | At sm: 112px circles, 24px gap   | At lg: 128px circles, 32px gap; at xl: 136px         |
| Category listing   | 1 column below 480px                                  | 2 columns from 480px             | 3 columns from lg, larger horizontal gaps at lg/xl   |
| Listing header     | Stacked introduction                                  | Responsive text/spacing          | Two-column introduction at lg                        |
| Category hero      | Stacked text and image; image 16:10                   | Larger spacing/text at sm        | Text/image columns; image ordered second at lg       |
| Direct child links | Horizontally scrollable snap row, min-width 72vw each | sm grid with 2 columns           | lg grid with 4 columns                               |
| Category products  | 2 product columns; Filter button and Sort             | Still 2 columns with larger gaps | lg sidebar + 3 product columns; xl 4 product columns |
| Catalog filters    | Native modal drawer, width min(92vw, 26rem)           | Same below lg                    | Sticky sidebar top-28, visible at lg                 |
| Header navigation  | Mobile header/menu below 64rem                        | Same                             | Desktop header/static mega menu from 64rem           |
| Footer navigation  | Collapsible static groups                             | Responsive footer styling        | Static grouped links; no category-derived data       |

```text
Homepage, all widths:
  (circle) (circle) (circle) ... horizontal scroll

Category listing:
  <480px       480–1023px        >=1024px
  [card]       [card] [card]     [card] [card] [card]
  [card]       [card] [card]     [card] [card] [card]

Category products:
  <1024px                         >=1024px
  [Filter] [Sort]                  [sidebar] [products + sort]
  [product] [product]              [sidebar] [3 columns; 4 at xl]
```

The category row is not a mobile-only carousel. A listing-card image sizes hint uses 100vw below 640px, 50vw below 1024px and 33vw thereafter, while the actual two-column listing starts at 480px; between 480–639px that hint overestimates the card width. Category hero uses 100vw below 1024px and 55vw above. Global container-wrapper has max-width 90rem and theme-controlled horizontal padding.

## 18. Performance Behavior

| Implementation                                            | Benefit / limit                                                                                                      |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Category listing request-time server rendering            | Category content is fetched on server; no client category-grid orchestration                                         |
| React cache around getCategory                            | Shares slug lookup between page/metadata in rendering scope; not persistent API/HTTP caching                         |
| Parallel products/categories on /products                 | Reduces serial request latency; categories catch prevents options failures blocking products                         |
| Parallel children/products after detail lookup            | Overlaps requests; one failure still rejects the entire detail stage                                                 |
| React Query list key shared by two homepage rows/prefetch | Shares in-flight data/cache; filtering still executes in each component render                                       |
| Tree prefetch globally                                    | Warms a browser query that has no mounted tree-hook consumer; server /categories does not read it                    |
| No category cache dehydration from server pages           | Browser prefetch can duplicate server category requests                                                              |
| Full category arrays/tree                                 | No frontend/category-list pagination or virtualization; list fetch is not limited to roots                           |
| Recursive tree normalization                              | Walks every node returned; no depth/cycle protection                                                                 |
| CategoryCard rendering                                    | Displays two nested levels, not entire recursive subtree                                                             |
| next/image                                                | Responsive images with fill and supplied sizes; lazy home row, prioritized first three listing cards and detail hero |
| Dynamic headers/mobile menu                               | Splits navigation code; mobile menu loaded only after first open                                                     |
| URL state                                                 | Filtering/pagination handled by backend result pages; not by filtering full product arrays in browser                |
| No category-specific useMemo/React.memo                   | Root filtering and card work are not explicitly memoized                                                             |
| Backend public cache headers                              | Category routes max-age=300, s-maxage=900; category-products max-age=60, s-maxage=300                                |
| Backend repository projections/lean                       | Returns public fields and plain records instead of full hydrated Mongoose documents                                  |

Axios service methods do not opt into Next.js fetch caching, revalidate tags, use-cache directives, or unstable_cache. The backend's HTTP cache headers and React Query's staleTime are distinct mechanisms. Do not infer a shared server/browser cache from identical endpoint URLs.

Backend indexes relevant to category queries are unique slug, parent/isActive, isActive/level, productCount/isActive and a weighted text index over name/description/seo.keywords. The public frontend does not issue category text search or count sorting, even though those indexes exist.

## 19. Backend Integration Mapping

Backend sources inspected:

- `../server/src/modules/category/category.controller.ts`
- `../server/src/modules/category/category.service.ts`
- `../server/src/modules/category/category.repository.ts`
- `../server/src/modules/category/schemas/category.schema.ts`
- `../server/src/modules/category/interfaces/category.interface.ts`
- Category query, slug, product-query and response DTOs.
- Product query/service/repository, global validation/response/error handling and product exception filter.

### Complete consumed-endpoint map

| Frontend method                          | Backend controller → service → repository                                                 | Request/response semantics                                                                                               | UI output                                                      |
| ---------------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------- |
| getCategories                            | findAll → findAll → findPublicCategories                                                  | GET flat active categories; optional backend level unused by client; sorted level/name                                   | Root home rows; all-level catalog radio options, if normalized |
| getCategoryTree                          | findTree → findTree → findPublicCategories                                                | Active categories assembled into children objects; roots have no parent; child names sorted                              | Root cards with children/grandchildren, if normalized          |
| getCategoryBySlug                        | findBySlug → getBySlug → findPublicBySlug                                                 | Validated slug, backend lowercases; active category only                                                                 | Hero, stored count, metadata, if normalized                    |
| getCategoryChildren                      | findChildren → getBySlug + findChildrenByIds                                              | Direct active children identified from parent's children references, alphabetic name sort                                | “Explore within” links, if normalized                          |
| getCategoryProducts                      | findProducts → getBySlug + findDescendantIds + ProductService.findAll                     | Active root/descendants traversed with visited set; sends category IDs to product filtering; paginated result            | Shared product grid and pagination                             |
| productService.getProducts with category | ProductController.findAll → ProductService.findAll → ProductRepository.findPublicProducts | Product query category is a validated MongoDB ID; root ID alone is not equivalent to category-products subtree expansion | General filtered catalog                                       |

Backend products-in-category uses the active root **and active descendants**, not just direct children. Traversal reads stored children references; inactive branches are not followed. The frontend does not request descendants itself or calculate descendant IDs.

### Actual public Category fields

Backend projection is _id, name, slug, description, image, seo, parent, children, level, productCount, createdAt, updatedAt. Flat/detail/children responses contain children IDs; tree replaces children with nested objects. No ancestors are included. isActive is internal and excluded. No generated categoryId, isFeatured or status exists.

Representative raw list/detail record (illustrative values, actual backend shape):

```json
{
  "_id": "6a8155a45e7087166ffe8dfd",
  "name": "Gift Hampers",
  "slug": "gift-hampers",
  "description": "Thoughtful gift sets for special moments.",
  "image": { "url": "/images/utils/no-image.jpg" },
  "seo": {
    "title": "Gift Hampers",
    "description": "Explore thoughtful gift sets.",
    "keywords": ["gifts", "hampers"]
  },
  "parent": null,
  "children": [],
  "level": 0,
  "productCount": 12,
  "createdAt": "2026-09-01T10:00:00.000Z",
  "updatedAt": "2026-09-16T10:00:00.000Z"
}
```

This record is valid for the inspected backend but normalizeCategory rejects it because ancestors is absent. Empty arrays avoid that mapping failure. A normalized compatible record would contain id/parentId/ancestorIds instead of _id/parent/ancestors; that describes the declared frontend contract, not current server output.

### Product count, SEO and module relationships

productCount is a stored nonnegative backend number with default 0. No increment/decrement/recalculation implementation was found in the inspected Website Server sources. The frontend neither maintains nor calculates it. Do not promise real-time correctness or assume it equals pagination.total; category-products can include descendants and filtered subsets while the displayed count remains the category record's value.

CategorySeo has optional title/description and required keywords array. Only detail metadata consumes it. The category frontend has no canonical URL field or SEO edit form. Backend schema enforces title max 70 and description max 170; category name/slug/description limits are 120/140/1000.

Product Module is directly integrated through CategoryService.findProducts on the backend and shared product UI on the frontend. Orders/checkout use products and order items, not a Category API call or category payload assembled by this feature. No direct category dependency was found in the inspected order sources. Any external admin dashboard that maintains category data is outside this frontend; no admin Category feature was found here or in the inspected public category controller.

### Swagger and validation boundary

CategoryController is @ApiTags("Categories") and @Public(), with @ApiOperation, @ApiOkResponse, @ApiBadRequestResponse, @ApiNotFoundResponse and slug/query annotations. Swagger is exposed by the backend at /docs. Frontend types are manually declared, not generated from Swagger.

Backend GlobalValidationPipe uses transform=true, whitelist=true, forbidNonWhitelisted=true and implicit conversion. Slugs use string/max-length/letters-numbers-hyphen validation; level uses optional numeric integer >=0. Product parameters use the Product query validation with category omitted for slug-scoped requests. Frontend controls and TypeScript are not substitutes for that validation.

### API collection: every frontend Category endpoint

All five requests are public GETs with no body. An optional Firebase Bearer header can be attached by the browser, but category auth is not required. Examples below use Bash cURL; Postman equivalents are in the table. Use the actual API URL configured for your environment.

```bash
API_URL='https://server-w0he.onrender.com'

# Flat list: optional backend level is deliberately not sent by this client.
curl --request GET "$API_URL/categories" --header 'Accept: application/json'

# Tree roots with recursive children.
curl --request GET "$API_URL/categories/tree" --header 'Accept: application/json'

# One category.
curl --request GET "$API_URL/categories/gift-hampers" --header 'Accept: application/json'

# Direct children.
curl --request GET "$API_URL/categories/gift-hampers/children" --header 'Accept: application/json'

# Products from category and active descendants, with page filters.
curl --get "$API_URL/categories/gift-hampers/products" \
  --header 'Accept: application/json' \
  --data-urlencode 'page=1' \
  --data-urlencode 'limit=24' \
  --data-urlencode 'search=gift' \
  --data-urlencode 'sort=price_asc' \
  --data-urlencode 'minPrice=0' \
  --data-urlencode 'maxPrice=1000' \
  --data-urlencode 'rating=4' \
  --data-urlencode 'available=true'
```

| Postman request name | Method and URL                              | Parameters/body/auth                     | Expected response data          |
| -------------------- | ------------------------------------------- | ---------------------------------------- | ------------------------------- |
| Category list        | GET {{apiUrl}}/categories                   | No body; No Auth; Accept JSON            | Category record array           |
| Category tree        | GET {{apiUrl}}/categories/tree              | No body; No Auth; Accept JSON            | Recursive root-node array       |
| Category detail      | GET {{apiUrl}}/categories/{{slug}}          | Set slug to existing value; no body/auth | One record                      |
| Category children    | GET {{apiUrl}}/categories/{{slug}}/children | Existing parent slug; no body/auth       | Direct-child array, possibly [] |
| Category products    | GET {{apiUrl}}/categories/{{slug}}/products | Params from cURL; no body/auth           | products/pagination object      |

In Postman set collection/environment variables apiUrl and slug. Inspect the raw body before comparing it to the service's normalized result. Postman/cURL success does not exercise frontend normalization or browser CORS.

List/children success envelope with an empty array:

```json
{
  "success": true,
  "timestamp": "2026-09-16T12:00:00.000Z",
  "data": []
}
```

Nonempty list/children data is an array of records shaped like the raw example. Detail data is one such object.

Tree success envelope, illustrative leaf root:

```json
{
  "success": true,
  "timestamp": "2026-09-16T12:00:00.000Z",
  "data": [
    {
      "_id": "6a8155a45e7087166ffe8dfd",
      "name": "Gift Hampers",
      "slug": "gift-hampers",
      "seo": { "keywords": [] },
      "parent": null,
      "children": [],
      "level": 0,
      "productCount": 0,
      "createdAt": "2026-09-01T10:00:00.000Z",
      "updatedAt": "2026-09-16T10:00:00.000Z"
    }
  ]
}
```

Nested children use the same node structure. They do not contain ancestors either.

Category-products success envelope with no matches:

```json
{
  "success": true,
  "timestamp": "2026-09-16T12:00:00.000Z",
  "data": {
    "products": [],
    "pagination": {
      "page": 1,
      "limit": 24,
      "total": 0,
      "totalPages": 0
    }
  }
}
```

Nonempty products use Product from types/product.ts, including _id/productId/name/slug/category, images, variants, customization, pricing, ratings and SEO. Product/card consumers unwrap the inner products array, not the full envelope.

## 20. Frontend Integration Examples and Data Flow Walkthroughs

These examples use existing APIs. They are documentation examples, not added code. Category methods currently reject incompatible nonempty backend responses as described above; do not assume the snippets bypass that defect.

### Fetch category options

```ts
import { categoryService } from "@/services/category";

const response = await categoryService.getCategories();
const categories = response.data; // already the application envelope
const roots = categories.filter((category) => category.level === 0);
```

No Axios .data.data access is needed for the first four category methods. Using it would introduce a second response-shape bug.

### Client query rendering, following the existing component

```tsx
const query = useCategories();

if (query.isLoading) return <CategorySkeleton />;
if (query.isError)
  return <button onClick={() => void query.refetch()}>Try again</button>;

const roots = (query.data?.data ?? []).filter(
  (category) => category.level === 0,
);
```

CategorySkeleton is private to CategoryCards.tsx; it is not an exported component to import elsewhere. A new consumer would supply its own existing-compatible loading UI rather than importing that private symbol.

### Fetch category products

```ts
const response = await categoryService.getCategoryProducts("gift-hampers", {
  page: 1,
  limit: 24,
  sort: "price_asc",
});
const products = response.data.data.products;
const pagination = response.data.data.pagination;
```

The existing category page fetches children/products with Promise.all after the detail lookup. This standalone method does not run category normalization.

### Use the existing hierarchy card

```tsx
<CategoryCard category={category} priority={index < 3} />
```

category must be CategoryTreeNode with children arrays. A flat Category record cannot be passed as a valid tree card without supplying a compatible hierarchy.

### Admin examples

Admin create/update/delete cannot be demonstrated using existing frontend category code: no mutation service method, form, route, hook or authorization workflow exists. Do not send invented POST/PATCH/DELETE /categories requests based on this document.

### Homepage discovery sequence

```mermaid
sequenceDiagram
  participant User
  participant Home
  participant Rows as Two CategoryCards
  participant Query as React Query
  participant Service as categoryService
  participant API as NestJS API
  User->>Home: Open /
  Home->>Rows: Render FeaturedCategories and OccasionCollections
  Rows->>Query: useCategories, shared categories key
  Query->>Service: getCategories(signal)
  Service->>API: GET /categories
  API-->>Service: Success envelope with records
  alt Required normalization inputs exist
    Service-->>Query: Normalized envelope
    Query-->>Rows: data
    Rows->>Rows: Filter level === 0, render circles/names
  else Current backend has no ancestors
    Service-->>Query: TypeError rejection
    Query-->>Rows: Retry, then isError
    Rows-->>User: Collections could not be loaded / Try again
  end
```

Both rows share category data but each renders its own loading/error/empty UI. Clicking a rendered circle navigates to a slug-valued /products category query; that is the separate mismatch documented in section 13.

### Categories listing

```text
Open /categories
  -> CategoriesPage awaits connection()
  -> getCategoryTree()
  -> shared Axios GET /categories/tree
  -> normalizeCategoryTree for every root/child
  -> current missing ancestors: error.tsx
  -> compatible nonempty response: root count + CategoryCard grid
  -> empty response: Collections are taking shape
  -> main/child/grandchild link: /categories/<slug>
```

Browser initialization may independently prefetch list/tree because AppProviders also wraps this server page. That cache is not the data source for CategoriesPage.

### Category detail

```mermaid
sequenceDiagram
  participant User
  participant Page as Page / generateMetadata
  participant Lookup as cache(getCategory)
  participant Service as categoryService
  participant API as NestJS API
  User->>Page: Open /categories/slug with query
  Page->>Lookup: loadCategory(slug)
  Lookup->>Service: getCategoryBySlug
  Service->>API: GET /categories/slug
  API-->>Service: Category envelope
  Service-->>Lookup: Normalize or reject
  alt Lookup succeeds
    Lookup-->>Page: Shared category result
    par Children
      Page->>Service: getCategoryChildren(slug)
      Service->>API: GET /categories/slug/children
    and Products
      Page->>Service: getCategoryProducts(slug, parsed query)
      Service->>API: GET /categories/slug/products
    end
    Page-->>User: Hero, children, stored count, product grid
  else ApiError status 404
    Page-->>User: Not-found collection UI
  else Other failure
    Page-->>User: Category error boundary
  end
```

Metadata uses category SEO/image but catches failures into generic title. Page rendering still fails independently. Filter apply/sort/page links change search parameters, causing another server result render. No Redux update occurs.

### Catalog filtering

```text
Open /products or /products?category=<id>
  -> server parseQuery
  -> parallel getProducts(params) and getCategories()
  -> category success: radio labels + category.id values
  -> category failure: [] options, products can still render
  -> shopper chooses radio (local state)
  -> Apply filters copies URL, sets category ID, removes page
  -> router.push, scroll=false
  -> next ProductsPage render requests filtered Product API
```

A slug value is copied unchanged and reaches @IsMongoId validation; there is no hidden resolver. Category selection is not client filtering of the currently rendered products.

### Global prefetch, static menus and product label

```text
Any page mounts QueryProvider
  -> useAppInitialization
  -> GET /health
  -> health success: prefetch categories list/tree plus product shelves
  -> children render throughout; no initialization gate

Desktop hover / mobile Categories submenu
  -> static navigationItems
  -> fixed labels and hrefs
  -> no category request or query-state update

Product detail
  -> Product API -> ProductHero -> ProductInfo
  -> raw product.category displayed
  -> no Category API join to name/slug
```

## 21. Developer Debugging Guide

| Symptom                                                   | Where to inspect                                             | Confirm before changing anything                                                                        |
| --------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| Both homepage rows show category error                    | CategoryCards → useCategories → category.service.ts          | Network body vs ancestors requirement; successful HTTP status can still produce normalization rejection |
| /categories error despite tree 200                        | getCategoryTree/normalizeCategoryTree                        | Each node's ancestors and children fields; current backend omits ancestors                              |
| Detail never requests children/products                   | loadCategory/getCategoryBySlug                               | Initial lookup or normalization rejected before parallel calls                                          |
| Detail 404 looks like route error                         | loadCategory and API parser                                  | Is it an ApiError with status 404, or a plain local TypeError?                                          |
| Clicking home category breaks /products                   | CategoryCards href; ProductsPage parseQuery; ProductQueryDto | URL contains slug while backend requires ObjectId                                                       |
| No category options but products load                     | ProductsPage categories catch                                | Catch deliberately replaces category errors with []; examine server request and normalization           |
| Only All categories appears on detail                     | ProductFilters/FilterFields                                  | categories default [], showCategory=false does not guard category fieldset                              |
| Search absent on detail                                   | FilterFields showCategory condition                          | That flag currently hides Search                                                                        |
| Occasion row duplicates home collections                  | OccasionCollections and CategoryCards                        | Same component/query/root filter; no occasion endpoint                                                  |
| Menu labels do not match API                              | config/navigation.ts                                         | Static data is independent of backend category responses                                                |
| /collections menu link 404                                | App Router tree and next.config.ts                           | No implemented route/rewrite; category data fetch is not involved                                       |
| Wrong request host                                        | config/env.ts, root .env family, built client bundle         | NEXT_PUBLIC_API_URL, restarts/rebuilds, environment precedence                                          |
| Request blocked by CORS                                   | Browser console/Network; backend main.ts                     | Exact frontend origin and credentials policy; cURL alone does not test CORS                             |
| No visible category fetch in browser on category pages    | Server page/service calls                                    | These requests execute on Next server; inspect its logs instead                                         |
| Too many category requests                                | QueryProvider initialization and direct server pages         | Separate browser/server flows; duplicate home observers share one key                                   |
| Old data survives navigation                              | QueryProvider options/cache                                  | staleTime/refetchOnMount=false; navigation alone does not force refresh                                 |
| Broken category image                                     | URL branch, fallback file, next/image optimizer/upstream     | Missing URL versus empty string versus upstream 404; no onError substitution                            |
| Count differs from products                               | CategoryPage total and API pagination                        | Stored productCount is not filtered pagination.total                                                    |
| Category label is a long ID                               | ProductInfo                                                  | Raw product.category is rendered without category-name lookup                                           |
| TypeScript passes but page throws                         | category types and normalizers                               | Axios generics assert shape; no runtime schema validation                                               |
| ApiError.code is ERR_BAD_REQUEST instead of category code | errors.ts, details, backend error filter                     | Standard category API errorCode is only in details.errorCode                                            |
| Missing API configuration throws on import                | env.ts                                                       | Required URL is checked at module evaluation, not only request time                                     |

### Practical inspection commands

```powershell
rg -n 'categoryService|useCategories|/categories|category=' src
rg -n 'ancestors|children|normalizeCategory' src/services/category src/types/category.ts
rg -n 'category|children|parent' ../server/src/modules/category
rg -n 'showCategory|value={category.id}' src/components/product/ProductListing
rg -n '/collections/|/occasions' src/config/navigation.ts
npm run typecheck
npm run lint
```

The first commands are read-only audits. Typecheck/lint can detect static issues; they do not prove backend response compatibility. Compare actual fields and extraction depths before adding guards that would hide contract drift.

There are no dedicated category regression tests in the current tests directory. Existing product/checkout scripts exercise other features; a successful product test is not evidence that category normalization works. No browser screenshots or new runtime verification were produced for this documentation-only task.

### Common maintenance/debugging workflows

- **Add/change category content:** this frontend has no editor. Inspect the actual external data-management producer, then verify the public API output and affected screens.
- **Trace a category fetch:** determine server versus client first; inspect its service method and expected return shape, then normalization and the UI branch.
- **Debug validation:** compare generated URL to the backend DTO; distinguish slug paths from MongoDB ID queries; inspect message arrays/details.
- **Debug duplicate names/slugs:** names are display text, IDs are keys/filter values, slugs are lookup paths. Backend unique slug constraint prevents duplicate slugs, but no frontend duplicate-check/edit workflow exists.
- **Debug SEO-only changes:** detail metadata reads the category; list/home visible labels do not read SEO. Request/cache scope can affect when updates are observed.
- **Debug an image change:** inspect image.url and upstream fetch separately; missing and failed URLs take different branches.
- **Debug empty results:** empty arrays, no root level records, failed normalization, and no matching products are distinct states.

## 22. File Dependency Map

Arrows indicate imports/calls or framework composition, not interchangeable cache ownership.

```mermaid
flowchart TD
  Home[app/page.tsx] --> Featured[FeaturedCategories]
  Home --> Occasions[OccasionCollections]
  Home --> Hero[Hero / PersonalizedBanner]
  Featured --> Cards[CategoryCards]
  Occasions --> Cards
  Cards --> ListHook[useCategories]
  ListHook --> Service[categoryService]
  CategoryListing[app/categories/page.tsx] --> Service
  CategoryListing --> TreeCard[CategoryCard]
  CategoryDetail[app/categories/slug/page.tsx] --> Service
  CategoryDetail --> Parser[parseCatalogQuery]
  CategoryDetail --> Controls[ProductFilters / SortSelect]
  CategoryDetail --> Grid[ProductGrid / CatalogPagination]
  Catalog[app/products/page.tsx] --> Service
  Catalog --> ProductService[productService]
  Catalog --> Controls
  Service --> API[apiClient / ENDPOINTS]
  Service --> Types[BackendCategory / Category / Tree types]
  ListHook --> Keys[lib/queryKeys]
  OtherHooks[Four exported unused category hooks] --> Service
  OtherHooks --> Keys
  Providers[QueryProvider] --> Init[useAppInitialization]
  Init --> Service
  Init --> Keys
  Header[Header variants] --> Navigation[Navigation / MobileMenu]
  Navigation --> Static[config/navigation]
  Navigation --> Mega[MegaMenu]
  Footer[Footer] --> Static
  ProductPage[Product detail] --> Info[ProductHero / ProductInfo]
  Info --> Raw[product.category raw label]
```

### Dependency inventory for feature/shared files

| Target                                                              | Direct or framework consumers                                                                                                      |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| category.service.ts and category/index.ts                           | Five hooks, useAppInitialization, categories/page.tsx, categories/[slug]/page.tsx, products/page.tsx, services/index.ts re-export  |
| types/category.ts via types/index.ts                                | Category service; four envelope-based hooks; CategoryCard; ProductFilters; product hook gets response type indirectly from service |
| hooks/category/index.ts                                             | CategoryCards and hooks/index.ts                                                                                                   |
| useCategories.ts                                                    | category hook barrel → CategoryCards                                                                                               |
| useCategory/useCategoryChildren/useCategoryProducts/useCategoryTree | Hook barrels only; no mounted caller                                                                                               |
| lib/queryKeys.ts                                                    | Every category hook, initialization, lib/index.ts, services/queries/query-keys.ts re-export                                        |
| CategoryCards.tsx                                                   | FeaturedCategories and OccasionCollections                                                                                         |
| FeaturedCategories/OccasionCollections/Hero/PersonalizedBanner      | home/index.ts → app/page.tsx                                                                                                       |
| CategoryCard.tsx                                                    | category/index.ts → categories/page.tsx; components/index.ts also re-exports category barrel                                       |
| SectionHeading.tsx                                                  | FeaturedCategories and OccasionCollections among other home sections                                                               |
| ProductFilters.tsx                                                  | ProductListing/product barrels → products/page.tsx and category detail                                                             |
| SortSelect.tsx                                                      | Same two pages through product barrels                                                                                             |
| CatalogPagination.tsx                                               | Same pages; search page also uses it; parser consumes its CatalogSearchParams type                                                 |
| ProductGrid.tsx                                                     | Category detail and search page                                                                                                    |
| ProductCard.tsx                                                     | ProductGrid and catalog, among other product shelves                                                                               |
| lib/catalog-query.ts                                                | Category detail only; type imports from product/service barrels                                                                    |
| ProductInfo.tsx                                                     | ProductHero → product detail page                                                                                                  |
| config/navigation.ts                                                | Navigation, MegaMenu type import, MobileMenu, Footer; config/index.ts re-export                                                    |
| Header.tsx                                                          | layout via layouts/header barrels; dynamically selects DesktopHeader/MobileHeader                                                  |
| DesktopHeader.tsx                                                   | Header dynamic import; imports Navigation                                                                                          |
| MobileHeader.tsx                                                    | Header dynamic import; dynamic MobileMenu after first open                                                                         |
| Navigation.tsx                                                      | DesktopHeader; imports MegaMenu                                                                                                    |
| MobileMenu.tsx                                                      | MobileHeader dynamic import                                                                                                        |
| MegaMenu.tsx                                                        | Navigation                                                                                                                         |
| Footer.tsx                                                          | layout via layouts barrels                                                                                                         |
| categories route loading/error/not-found files                      | App Router file conventions, not explicit page imports                                                                             |
| providers/QueryProvider.tsx                                         | app-providers.tsx                                                                                                                  |
| providers/app-providers.tsx                                         | providers/index.ts → layout                                                                                                        |
| services/api/api.ts                                                 | services/api/index.ts → category service and initialization                                                                        |
| services/api/endpoints.ts                                           | services/api/index.ts → category/product service and initialization                                                                |
| services/api/errors.ts                                              | Axios module; category detail imports ApiError directly                                                                            |
| services/api/types.ts                                               | Category service/hooks via API barrel                                                                                              |
| config/env.ts                                                       | config/index.ts → API client                                                                                                       |
| firebase/auth.ts                                                    | API client dynamic import; depends on firebase/client.ts                                                                           |
| types/pagination.ts and types/product.ts                            | Category service, product controls/cards and API product results                                                                   |
| services/queries/index.ts/query-keys.ts and lib/index.ts            | Re-export existing keys; no separate category query implementation                                                                 |
| types/api.ts                                                        | types/index.ts public payload exports; category service uses service-layer ApiResponse instead                                     |
| store/store.ts                                                      | Redux provider, confirming unrelated reducers only                                                                                 |
| globals.css/theme.css                                               | RootLayout import and nested CSS import                                                                                            |
| no-image.jpg                                                        | CategoryCards fallback URL                                                                                                         |
| next.config.ts/.env/package.json/tsconfig.json                      | Framework/runtime/compiler configuration, not page component imports                                                               |
| app/search/page.tsx and layouts/Search/Search.tsx                   | App Router/header/menu; audited negative evidence for category search                                                              |

All category-facing app/pages are reached through the App Router; their existence does not require an explicit import in a central routes file. Barrel exports expose APIs but do not themselves cause network requests.

## 23. Future Maintenance Guide

### Add a category field

1. Verify the producer contract in the Website Server and any actual external management app.
2. Decide whether the field belongs in the public category projection, not just the database schema.
3. Update backend schema/interface/response DTO where applicable.
4. Update Category/BackendCategory or nested/frontend tree types to reflect the real response.
5. Review normalizeCategory's rest/spread behavior and any renamed fields; extra properties are not automatically validated.
6. Identify screens in section 11 that should show the property. Do not add it to every screen by default.
7. Update metadata separately if the field affects SEO.
8. Verify both flat and tree response shapes, empty arrays, leaf children, and server/client error paths.
9. Update this document's types, API map, UI matrix and dependency inventory.

Adding the missing ancestors expectation to an example is not a fix. Resolve the actual contract disagreement explicitly, with an agreed canonical model and matching consumers.

### Add or consume an endpoint

1. Confirm the backend route, authentication, validation and real envelope.
2. Add its path to centralized ENDPOINTS with proper slug encoding.
3. Add a method to the existing category service, preserving a deliberate/documented result shape.
4. For a client consumer, add a lib/queryKeys entry and a category hook with AbortSignal forwarding and appropriate slug guard.
5. For a server consumer, call the service from the relevant page and add route-level state where needed.
6. Implement only actual rendered UI, then document its trigger/response/empty/error behavior.
7. Keep unused exported hooks distinguishable from mounted feature flows.

The backend's descendants/details endpoints are available candidates but are currently unconsumed. Their payloads differ from tree/flat expectations and should not be passed blindly into current normalizers/cards.

### Change filters or routing

Keep /categories/<slug> path identity separate from /products?category=<ObjectId>. Fixing a slug-to-ID flow requires an explicit design and verified producer/consumer change. Review homepage circles, both personalisation links, ProductFilters values, ProductsPage parseQuery, backend ProductQueryDto and any static menu routes together.

ProductFilters' showCategory defect should be addressed as a separate code task, including the Search fieldset and unconditional Category fieldset. Category-detail API parameters must not introduce a category query key rejected by its DTO.

Filter apply removes page but preserves existing sort/unknown raw parameters; clear removes all query parameters. Pagination preserves raw query parameters. Keep these behaviors consistent when adding new filters and document changes.

### Update hierarchy rendering

Current CategoryCard shows children and grandchildren; it is not recursive. A deeper UI needs an explicit visual/navigation approach, backend consistency checks and matching TypeScript types. Validate child-array shapes and handle malformed/cyclic data intentionally; current tree normalizer lacks cycle protection.

Use parent/children semantics from the actual backend rather than assuming ancestor arrays exist. Homepage roots use level===0 while backend tree roots use absence of parent; consider both when diagnosing inconsistent hierarchy data.

### Category mutations and admin access

No existing category admin workflow can be extended by merely invoking an undocumented route. If mutations are added in a separate authorized task, inspect the real admin backend/auth requirements first, add service/form/error handling deliberately, and invalidate affected list/tree/detail/children/product caches as appropriate. There is no existing category invalidation/mutation implementation to preserve.

### Security and validation boundaries

Current category endpoints are public via @Public(). Optional Firebase browser authentication is attached by the shared client; it does not restrict category visibility or enforce admin roles. No frontend category RBAC or category JWT management exists.

React renders names/descriptions as text; category components do not use dangerouslySetInnerHTML. Slug encoding protects URL segment construction, not data integrity. Filter values, image URLs and nested response shapes are not runtime-sanitized by TypeScript.

next.config.ts currently allows all HTTP/HTTPS remote image hosts. Missing/invalid image URLs and upstream availability still need investigation; this configuration is not a category image-domain allowlist.

getFirebaseIdToken catches synchronous setup errors but returns user.getIdToken() without awaiting it inside the try, so an asynchronous token rejection or failed dynamic import can still reject shared requests. This is shared client behavior, not a category-specific permission guard.

### Verification and documentation discipline

This audit used source/file/call-site searches and read-only backend contract inspection. It did not change runtime source, install packages, invoke category mutations, or assert current production responses from new live requests. JSON/cURL/Postman examples are source-faithful illustrations.

For a future Category code change, verify:

- Current backend contract versus frontend normalizers, especially the existing missing-ancestors defect.
- GET list/tree/detail/children/products at the actual configured URL.
- Browser calls versus server calls, CORS/credentials and optional auth failures.
- Root-only home behavior and duplicate occasion row behavior.
- ID-valued catalog filtering, detail slug routing and filter/sort/page state.
- Loading, empty, error, retry, 404, invalid inputs and broken/missing images.
- Metadata, stored-count versus filtered-total behavior and responsive layouts.
- TypeScript, lint and build checks appropriate to the changed code.

For this documentation-only task, validation is document structure/example/link/source coverage plus source-file integrity; application tests are not evidence needed to validate a prose-only addition. Existing unrelated working-tree changes are outside this document's authorship.

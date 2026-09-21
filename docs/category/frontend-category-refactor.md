# Frontend Category Refactor

> Routing update (2026-09-21): The singular-only URL and permanent redirect described below were superseded by [Category routing architecture](category-routing.md). Level-0 product categories now use `/categories/[slug]`; positive-level child-category pages use `/category/[slug]`. This document remains the record of the 2026-09-16 implementation.

Implementation date: 2026-09-16. Paths are relative to this frontend repository. This document describes the hierarchy refactor in the current working tree. The older [frontend category audit](frontend-category.md) describes the implementation before this change.

## Scope and hierarchy rules

The frontend uses the existing NestJS public Category API through `categoryService`. Backend source was inspected read-only; no backend code, endpoints, authentication, environment configuration, or dependencies were changed by this refactor.

| Context                               | Records displayed                                                                                         | Backend request                      |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| Homepage FeaturedCategories           | Exactly `level === 0`                                                                                     | `GET /categories?level=0`            |
| Homepage OccasionCollections          | Exactly `level === 1`                                                                                     | `GET /categories?level=1`            |
| General product filters               | Exactly `level === 0`; values are category IDs                                                            | `GET /categories?level=0`            |
| Desktop/mobile Categories navigation  | Exactly `level === 0`                                                                                     | Shared homepage root-list query      |
| All categories page                   | Nested categories returned by the tree API                                                                | `GET /categories/tree`               |
| Category detail, level 0              | Category hero, breadcrumb, product grid, sorting, search, existing price/rating/stock filters, pagination | Detail followed by slug products API |
| Category detail, level greater than 0 | Category hero, breadcrumb, direct child-category cards                                                    | Detail followed by slug children API |

The detail-page decision follows the returned **level**, as requested. It does not infer the level from `parent`, the presence of children, the slug, or a marketing label. For example, a level-0 record with a non-null parent still shows products. A level-1 record with a null parent still shows children. Positive-level leaves show a child-category empty state; they do not switch to products automatically.

## API usage audit

Every production caller of a category service method is listed below, including exported hooks that currently have no mounted consumers. Components call these hooks or receive data through props; they do not create their own Axios instances.

| API                                                                    | File                                                              | Purpose                                                                                                                           |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| All five category service methods / six allowed request forms          | `src/services/category/category.service.ts`                       | Sole category request implementation; normalization of list/detail/tree/children responses                                        |
| `/categories`, `/categories/tree`, slug/detail/children/products paths | `src/services/api/endpoints.ts`                                   | Existing encoded endpoint definitions; unchanged                                                                                  |
| `GET /categories`, optionally `?level=n`                               | `src/hooks/category/useCategories.ts`                             | Shared client list query, query key includes params; cancellation forwarded                                                       |
| `GET /categories?level=0`                                              | `src/hooks/category/useCategoryNavigation.ts`                     | Builds Categories menu links from the root list through `useCategories`; no additional request implementation                     |
| `GET /categories?level=0` or `?level=1`                                | `src/components/home/CategoryCards/CategoryCards.tsx`             | Calls `useCategories({ level })`, then guards returned records by exact level                                                     |
| `GET /categories?level=0`                                              | `src/components/home/FeaturedCategories/FeaturedCategories.tsx`   | Configures CategoryCards with level 0; indirect consumer                                                                          |
| `GET /categories?level=1`                                              | `src/components/home/OccasionCollections/OccasionCollections.tsx` | Configures CategoryCards with level 1 and adaptive grid; indirect consumer                                                        |
| `GET /categories?level=0`                                              | `src/components/layouts/Navigation/Navigation.tsx`                | Calls shared navigation hook for desktop links and mega menu                                                                      |
| `GET /categories?level=0`                                              | `src/components/layouts/MobileMenu/MobileMenu.tsx`                | Calls the same navigation hook; displays root links in the existing expandable menu                                               |
| `GET /categories?level=0`, `?level=1`, and `/categories/tree`          | `src/hooks/useAppInitialization.ts`                               | Prefetches matching root/occasion query keys and the existing tree key after backend health succeeds                              |
| `GET /categories?level=0`                                              | `src/app/products/page.tsx`                                       | Server-side category options for ProductFilters; a category-list failure falls back to no category options while keeping products |
| `GET /categories/tree`                                                 | `src/app/categories/page.tsx`                                     | Server-side tree listing; preserves loading/error/empty behavior                                                                  |
| `GET /categories/:slug`                                                | `src/app/category/[slug]/page.tsx`                                | Always resolves category before choosing a branch; also supplies dynamic metadata                                                 |
| `GET /categories/:slug/products`                                       | `src/app/category/[slug]/page.tsx`                                | Only level-0 product listing, preserving catalog query parameters                                                                 |
| `GET /categories/:slug/children`                                       | `src/app/category/[slug]/page.tsx`                                | Only positive-level direct child listing                                                                                          |
| `GET /categories/:slug`                                                | `src/hooks/category/useCategory.ts`                               | Exported detail hook; not mounted by current category screens                                                                     |
| `GET /categories/tree`                                                 | `src/hooks/category/useCategoryTree.ts`                           | Exported tree hook; not mounted by current category screens                                                                       |
| `GET /categories/:slug/children`                                       | `src/hooks/category/useCategoryChildren.ts`                       | Exported children hook; not mounted by current category screens                                                                   |
| `GET /categories/:slug/products`                                       | `src/hooks/category/useCategoryProducts.ts`                       | Exported products hook; not mounted by current category screens                                                                   |

The homepage `src/app/page.tsx` renders both homepage wrappers. `src/components/layouts/Header/Header.tsx` mounts desktop Navigation and MobileMenu. `MegaMenu.tsx` consumes navigation props without fetching. `CategoryCard.tsx`, `CategoryGrid.tsx`, ProductFilters, ProductInfo, and the two personalized marketing links do not call category APIs.

No frontend calls were introduced for descendants, admin mutations, IDs in slug URLs, or additional endpoints. `GET /products?category=<MongoDB ID>` remains the existing Product API used by the general catalog; it is not a new Category endpoint.

### Service methods and response boundaries

| Method                                                 | Inputs                                     | Result shape                                                        | Transformation                               |
| ------------------------------------------------------ | ------------------------------------------ | ------------------------------------------------------------------- | -------------------------------------------- |
| `getCategories(params = {}, options = {})`             | `level?: number`, optional AbortSignal     | `ApiResponse<Category[]>`                                           | Normalizes every flat record                 |
| `getCategoryBySlug(slug, options = {})`                | Slug, optional AbortSignal                 | `ApiResponse<Category>`                                             | Normalizes one record                        |
| `getCategoryTree(options = {})`                        | Optional AbortSignal                       | `ApiResponse<CategoryTreeNode[]>`                                   | Recursively normalizes nested nodes          |
| `getCategoryChildren(slug, options = {})`              | Slug, optional AbortSignal                 | `ApiResponse<Category[]>`                                           | Normalizes direct children                   |
| `getCategoryProducts(slug, params = {}, options = {})` | Slug, catalog params, optional AbortSignal | Axios response containing `ApiResponse<PaginatedResponse<Product>>` | Preserves existing product response contract |

List/detail/tree/children consumers read `response.data`. Product consumers read `response.data.data.products` and `response.data.data.pagination`. This existing difference was retained to avoid changing unrelated consumers.

Supported category product parameters are `page`, `limit`, `search`, `sort` (`newest`, `price_asc`, `price_desc`, `rating`), `minPrice`, `maxPrice`, `rating`, and `available`. The slug establishes the collection; the detail page ignores the general catalog's `category` query value.

## Contract and normalization

`src/types/category.ts` distinguishes flat records from nested tree nodes:

| Property                         | Normalized frontend type                                       | Behavior                                                                      |
| -------------------------------- | -------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `id`                             | `string`                                                       | Mapped from backend `_id`; React keys and general product-filter values       |
| `name`, `slug`                   | `string`                                                       | Visible label and encoded category URL                                        |
| `description`                    | Optional string                                                | Card/hero copy when provided                                                  |
| `image`                          | Optional `{ url: string }`                                     | Next Image when URL is nonempty                                               |
| `seo`                            | `{ title?: string; description?: string; keywords: string[] }` | Dynamic page metadata                                                         |
| `parent`                         | `string \| null`                                               | Preserved backend parent ID; missing parent becomes null                      |
| `children` on `Category`         | `string[]`                                                     | Backend direct-child IDs; missing legacy field becomes `[]`                   |
| `children` on `CategoryTreeNode` | `CategoryTreeNode[]`                                           | Recursively nested objects from the tree endpoint                             |
| `level`                          | `number`                                                       | Exact homepage/filter selection and detail-page branching                     |
| `productCount`                   | `number`                                                       | Backend count; missing legacy field defaults to the backend schema default, 0 |
| `createdAt`, `updatedAt`         | `string`                                                       | Preserved serialized timestamps                                               |

`BackendCategory` allows omitted `parent`, `children`, and `productCount` because live legacy records omit these fields. Normalized frontend records always contain those fields. No `ancestors` array exists in the backend public response, so the old required `ancestors.map(...)` normalization and invented `parentId`/`ancestorIds` properties were removed. Parent IDs are not resolved to names by the frontend; breadcrumbs currently show Home / Categories / current category rather than fabricated ancestor breadcrumbs.

The actual shared implementation is:

```ts
function normalizeCategory(category: BackendCategory): Category {
  const { _id, parent, children, productCount, ...fields } = category;
  return {
    ...fields,
    id: _id,
    parent: parent ?? null,
    children: children ?? [],
    productCount: productCount ?? 0,
  };
}
```

Tree normalization handles nested children separately. CategoryCard accepts either flat records or tree nodes and displays nested link chips only when children are actual objects. It does not treat flat child IDs as objects or invent names/slugs. Product counts are not calculated from products or descendants on the frontend. Zero for an omitted count is a compatibility default, not proof that the category has no products.

## Component mapping

| Component / page          | Responsibility and visible behavior                                                                                                                                                        |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FeaturedCategories        | Existing section heading/aesthetic and horizontal circular category rail; level 0 only; heading ID now matches aria-labelledby                                                             |
| OccasionCollections       | Existing section heading/background; level-1 adaptive rectangular cards rather than a duplicate flat circular rail; matching heading ID                                                    |
| CategoryCards             | One fetching path with configurable level/layout, level guard, loading skeletons, retryable error, empty message                                                                           |
| CategoryGrid              | Maps every supplied category to the existing CategoryCard; no result limit or hardcoded card count; optional grid class and priority count                                                 |
| CategoryCard              | Existing rounded image/name/count/description, arrow hover, image zoom, focus ring; flat and nested category support; canonical slug links                                                 |
| ProductFilters            | Root-only category radios when enabled; general catalog preserves ID-based apply/clear behavior; category detail hides category selection while keeping search/rating/stock/price controls |
| `/category/[slug]`        | Existing hero/image fallback/breadcrumb; metadata and category lookup; level-driven content branch                                                                                         |
| `/categories`             | Existing all-categories tree page, now delegates card mapping to CategoryGrid with its original listing grid classes                                                                       |
| Navigation + MobileMenu   | Shared API-driven root Categories links; static Categories collections removed from configuration; existing other marketing/account links retained                                         |
| MegaMenu                  | Receives dynamic groups; root links in two columns with bounded vertical scrolling for large lists                                                                                         |
| Hero + PersonalizedBanner | Existing personalized CTA now uses canonical category slug routing instead of sending a slug as a Product API MongoDB-ID filter                                                            |
| ProductInfo               | Still displays the product's existing `category` field; no Category API call, ancestor resolution, or new lookup                                                                           |

### Loading, errors, empty states

- CategoryCards shows accessible `role="status"` skeletons. Circular layout retains the existing eight rail placeholders; grid layout uses four placeholders. Placeholder counts do not limit the eventual result count.
- A failed client list shows “Collections could not be loaded.” and “Try again”; the retry calls the same query's `refetch`. An empty exact-level list shows “No collections are available yet.”
- The category detail route uses a neutral collection/hero skeleton before its level is known. It does not imply that a positive-level route will show products.
- A missing detail category, represented by `ApiError` with status 404, calls `notFound()` and uses the migrated not-found UI. Other failures reach the existing retryable route error boundary.
- Empty positive-level children show “No collections are available within this category yet.” with a link to `/categories`.
- Empty level-0 products use the existing ProductGrid “No products found” state and clear-filters link. Sorting, search, rating, stock, and price filters remain available.
- Missing card images use the existing gradient/initial fallback; featured circles use `/images/utils/no-image.jpg`, including when the URL is an empty string. No new image-error interception was added.
- Navigation always retains the top-level Categories link; it has no dropdown children when the root query has no usable records.

## Data flow

### FeaturedCategories

```mermaid
flowchart TD
  Home[Homepage] --> Featured[FeaturedCategories]
  Featured --> Cards[CategoryCards: level 0]
  Cards --> Query[useCategories: root-list cache key]
  Query --> Service[categoryService.getCategories]
  Service --> API[GET /categories?level=0]
  API --> Normalize[Normalize IDs and hierarchy defaults]
  Normalize --> Guard[Filter level === 0]
  Guard --> Rail[Circular links to /category/slug]
```

### OccasionCollections

```mermaid
flowchart TD
  Home[Homepage] --> Occasion[OccasionCollections]
  Occasion --> Cards[CategoryCards: level 1, grid]
  Cards --> Query[useCategories: occasion-list cache key]
  Query --> Service[categoryService.getCategories]
  Service --> API[GET /categories?level=1]
  API --> Guard[Normalize and filter level === 1]
  Guard --> Grid[CategoryGrid maps all records]
  Grid --> Card[CategoryCard: image, name, count, canonical link]
```

### Category page: level 0

```mermaid
sequenceDiagram
  participant User
  participant Page as /category/[slug]
  participant Service as categoryService
  participant API as NestJS API
  User->>Page: Open category URL with catalog query params
  Page->>Service: getCategoryBySlug(slug)
  Service->>API: GET /categories/:slug
  API-->>Page: Category with level 0
  Page->>Service: getCategoryProducts(slug, productParams)
  Service->>API: GET /categories/:slug/products
  API-->>Page: products and pagination
  Page-->>User: Hero, breadcrumb, filters, sorting, products
  Note over Page,API: No children request in this branch
```

### Category page: level greater than 0

```mermaid
sequenceDiagram
  participant User
  participant Page as /category/[slug]
  participant Service as categoryService
  participant API as NestJS API
  User->>Page: Open category URL
  Page->>Service: getCategoryBySlug(slug)
  Service->>API: GET /categories/:slug
  API-->>Page: Category with positive level
  Page->>Service: getCategoryChildren(slug)
  Service->>API: GET /categories/:slug/children
  API-->>Page: Direct child categories
  Page-->>User: Hero, breadcrumb, child grid or empty message
  Note over Page,API: No products request, product grid, sorting, or filters
```

## Routing behavior

`src/lib/category.ts` centralizes frontend category URLs:

```ts
export function categoryHref(slug: string): string {
  return `/category/${encodeURIComponent(slug)}`;
}
```

All data-driven cards and Categories menu links use this helper. Frontend URLs are singular; backend API paths remain plural. `/categories` remains the all-category landing page.

The old `/categories/[slug]` route files moved to `/category/[slug]`. `next.config.ts` redirects `/categories/:slug` to `/category/:slug` permanently (HTTP 308); Next preserves query parameters, so bookmarked filters/sorting remain intact. The redirect affects frontend requests, not cross-origin backend `/categories/:slug` requests.

Root product controls use `categoryHref(category.slug)` as their base/clear URL. Applying filters preserves sorting and removes page; clearing filters returns to the category URL. General `/products` category radios still submit category IDs, as required by the existing Product API.

The static personalized CTA uses `/category/personalized`. This does not create a category: if that slug is absent, the existing not-found screen is expected. Other `/collections/*` and `/occasions/*` marketing links are unchanged and do not imply Category API consumers or newly implemented pages.

## Responsive behavior

The shared adaptive grid uses CSS Grid through Tailwind CSS v4:

```text
grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))]
```

Each card has a preferred minimum width of 16rem (256px at the default root font size), capped at the available width. `auto-fit` collapses unused tracks, and occupied tracks share remaining width. The result responds to both container width and record count without enumerating count-specific layouts.

| Number of cards | Narrow mobile container                       | Wide container                                                    |
| --------------- | --------------------------------------------- | ----------------------------------------------------------------- |
| 0               | Existing empty message                        | Existing empty message                                            |
| 1               | One full-width card                           | One full-width card                                               |
| 2               | Stack when two minimum-width cards cannot fit | Two equal columns                                                 |
| 3               | Stack or wrap according to width              | Three equal columns when space permits                            |
| 5               | All five cards wrap                           | Multiple rows once minimum widths and gaps exceed available width |
| 8 or more       | All cards remain in the grid                  | Responsive rows; no clipping or hidden result limit               |

At a 1440px viewport the actual 1312px container fits four minimum-width tracks with desktop gaps. Two and three records occupy two and three tracks; five and eight records wrap into two rows. At 390px, cards occupy one column. These are observed layouts, not hardcoded breakpoints for particular counts. Card images retain 4:3 aspect ratio, rounded corners, 500ms image zoom, and 200ms arrow movement. Featured circular links retain their scroll-snap rail and 96/112/128/136px sizes.

`/categories` explicitly supplies its original one/two/three-column listing classes to CategoryGrid, preserving that page's design. Child-category pages and occasions use the adaptive default. Existing mobile product-filter dialog and desktop sticky filter layout remain intact.

## Cache, transport, and performance

Category lists now use `['categories', 'list', { level }]`. Levels 0 and 1 cannot overwrite each other's data. The existing `['categories']` prefix remains useful for invalidation; tree/detail/children/products keys retain their existing forms. Initialization prefetch, desktop/mobile navigation, and homepage lists use the same level keys so React Query can share cached data and concurrent requests.

The unchanged QueryProvider has a 60-second stale time, five-minute garbage collection, two retries, reconnect refetch, and no mount/focus refetch. Initialization is background work and does not gate page rendering. Redux is not used for category state.

The category detail page remains a Server Component with promised `params` and `searchParams`. Category metadata and page lookup share React `cache` for request-local deduplication. The children or products request necessarily follows detail lookup because `level` chooses the endpoint. No permanent server data cache or new Suspense abstraction was added. `/categories` preserves its existing `connection()` call.

All requests use the existing Axios client in `src/services/api/api.ts`: `NEXT_PUBLIC_API_URL`, configured timeout (15 seconds by default), credentials, JSON headers, optional browser Firebase bearer token, and `ApiError` conversion. Public requests are still allowed without a token. Slugs are encoded by existing endpoint helpers. The local configuration uses `https://server-w0he.onrender.com`; it was not replaced with a guessed localhost URL. Only the API URL is documented; no secrets are included.

## Migration summary and files changed

| File(s)                                                                          | Exact responsibility of the change                                                                                                     |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `src/types/category.ts`                                                          | Accurate parent/flat children/tree children shapes; removed nonexistent ancestor fields; legacy optional backend count/children/parent |
| `src/services/category/category.service.ts`                                      | Shared safe normalization and typed level query params; preserves existing response boundaries                                         |
| `src/hooks/category/useCategories.ts`                                            | Accepts list params separately from query options; uses parameterized key and forwards signal                                          |
| `src/lib/queryKeys.ts`                                                           | Category list key includes filters                                                                                                     |
| `src/hooks/useAppInitialization.ts`                                              | Prefetches level-0 and level-1 lists with matching keys                                                                                |
| `src/lib/category.ts`                                                            | Added canonical, encoded frontend category URL helper                                                                                  |
| `src/components/home/CategoryCards/CategoryCards.tsx`                            | Shared exact-level fetching/rendering, adaptive layout option, grid skeletons, empty-image fallback                                    |
| `src/components/home/FeaturedCategories/FeaturedCategories.tsx`                  | Level-0 configuration and matching heading ID                                                                                          |
| `src/components/home/OccasionCollections/OccasionCollections.tsx`                | Level-1 adaptive grid configuration and matching heading ID                                                                            |
| `src/components/category/CategoryCard.tsx`                                       | Existing card supports flat/tree shapes and canonical category links                                                                   |
| `src/components/category/CategoryGrid.tsx`                                       | Added shared complete-result card mapping and adaptive grid                                                                            |
| `src/components/category/index.ts`                                               | Exports CategoryGrid                                                                                                                   |
| `src/app/categories/page.tsx`                                                    | Reuses CategoryGrid while preserving original tree listing layout                                                                      |
| `src/app/products/page.tsx`                                                      | Requests root-only category filter options                                                                                             |
| `src/components/product/ProductListing/ProductFilters.tsx`                       | Exact root guard, correct category-visibility condition, retains search in category detail                                             |
| `src/app/category/[slug]/page.tsx`                                               | Migrated detail route; detail-first level branching, product-only or child-only rendering, canonical controls                          |
| `src/app/category/[slug]/loading.tsx`                                            | Migrated route; neutral collection skeleton before level is known                                                                      |
| `src/app/category/[slug]/error.tsx`, `not-found.tsx`                             | Moved existing boundaries with the detail route; formatting only                                                                       |
| `src/app/categories/[slug]/{page,loading,error,not-found}.tsx`                   | Removed from old location as part of the route move                                                                                    |
| `next.config.ts`                                                                 | Added backward-compatible permanent slug-route redirect                                                                                |
| `src/hooks/category/useCategoryNavigation.ts`                                    | Added shared API-driven root menu mapping                                                                                              |
| `src/hooks/category/index.ts`                                                    | Exports navigation hook                                                                                                                |
| `src/config/navigation.ts`                                                       | Removed hardcoded Categories groups; keeps top-level and other navigation entries                                                      |
| `src/components/layouts/Navigation/Navigation.tsx`                               | Uses shared navigation hook and marks Categories active on canonical detail paths                                                      |
| `src/components/layouts/MobileMenu/MobileMenu.tsx`                               | Uses shared navigation hook; existing expandable/account behavior retained                                                             |
| `src/components/layouts/MegaMenu/MegaMenu.tsx`                                   | Bounded scrolling and two-column dynamic root links                                                                                    |
| `src/components/home/Hero/Hero.tsx`, `PersonalizedBanner/PersonalizedBanner.tsx` | Canonical slug CTA instead of invalid slug-as-ID product filter                                                                        |
| `tests/category-regression.cjs`                                                  | Added real-service/query/component/page regression coverage with isolated external stubs                                               |
| `tests/category-browser.mjs`                                                     | Added real API/browser/routing and isolated-tab responsive fixture checks                                                              |
| `docs/frontend-category.md`                                                      | Marked previous audit historical and linked this document                                                                              |
| `docs/frontend-category-refactor.md`                                             | Current implementation audit and migration guide                                                                                       |

There was already one category service; a competing service was not introduced. Shared CategoryCards now handles both homepage flows, CategoryGrid replaces repeated list/card mapping, navigation uses one shared mapping hook, and all category links use one URL helper. Repeated exact-level guards are intentional UI enforcement, not duplicated transport or normalization.

## Verification and deployment limitations

Completed checks for this refactor:

| Check                                                   | Result                                                                                                                                                                                                                                         |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `node --test tests/category-regression.cjs`             | Seven tests passed                                                                                                                                                                                                                             |
| `npm run typecheck`                                     | Passed after regenerating route types with `next typegen`                                                                                                                                                                                      |
| `npm run build`                                         | Passed; `/category/[slug]` appears as a dynamic route. Network-enabled retry was required for existing FAQ Google Fonts downloads                                                                                                              |
| Scoped ESLint on changed category source and test files | Passed with no errors or warnings                                                                                                                                                                                                              |
| Category browser checks                                 | Passed: live homepage lists/URLs, mobile and desktop 2/3/5/8 layouts, exact-level guard, empty state, live child/root pages, hidden category filter with preserved search, legacy 308 query preservation, no uncaught runtime/hydration errors |
| Existing `tests/home-products-browser.mjs`              | Passed: real featured/new-arrival requests, shared prefetch, loading, success, empty, error, retry, and no uncaught runtime/hydration errors                                                                                                   |
| Full-project ESLint                                     | Ten existing unrelated `react/no-unescaped-entities` errors: six in `src/app/careers/page.tsx` and four in `src/app/policies/faq/page.tsx`; one unused Careers import warning                                                                  |
| Scoped `git diff --check`                               | Passed; unrelated existing whitespace findings were not modified                                                                                                                                                                               |

Run from this repository with installed dependencies:

```powershell
node --test tests/category-regression.cjs
npm run typecheck
npm run build
```

`tests/category-browser.mjs` requires the real frontend at `http://localhost:3000` and an isolated Chrome debugging session at `http://127.0.0.1:9224`. Override `CATEGORY_TEST_ORIGIN` and `CHROME_DEBUG_ORIGIN` if needed. The script reads the configured public API, creates and closes one test tab, and never writes to the backend. Responsive fixtures modify only that tab's React Query cache; reload discards them.

The seven regression tests cover exact level URLs including zero, encoded slugs, forwarded cancellation, missing legacy children/count defaults, nested tree normalization, product response compatibility, propagated failures, separate level caches, level-0 and positive-level branching, 404 handling, root-only filters, search with hidden category selection, and homepage loading/error/empty/arbitrary counts.

Live API observations on 2026-09-16:

| Request                                     | Result                                        | Implication                                                                                               |
| ------------------------------------------- | --------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `/categories?level=0`                       | HTTP 200, 22 records                          | Root list works; some records omit children/count and some have non-null parents                          |
| `/categories?level=1`                       | HTTP 200, one Gift for Her record             | Occasion list works; null parent does not change positive-level branch                                    |
| `/categories/gift-for-her/children`         | HTTP 200, four records                        | Direct child API is the source of the positive-level page cards, even when returned children have level 0 |
| `/categories/wallet-card/products?limit=24` | HTTP 200, empty products and valid pagination | Root empty-product behavior can be verified against the real deployment                                   |
| `/categories/tree`                          | HTTP 500, Internal server error               | Existing all-category listing reaches its error boundary; background tree prefetch can log an error       |

The tree failure is upstream of the frontend. The inspected backend tree/traversal logic iterates `category.children`, while many live legacy category records omit that field. This is a likely explanation, not a server-log-confirmed diagnosis. Frontend normalization prevents local crashes on missing children; it cannot repair a backend exception before a response arrives. Backend changes are explicitly outside this task. The listing's existing retryable error screen is preserved rather than fabricating a hierarchy or silently replacing a failed tree with a flat response.

Consequently, do not interpret frontend checks as proof that every deployed category's product endpoint or the tree endpoint works. Unrelated existing working-tree changes and unrelated pre-existing lint errors are outside this refactor.

## Maintenance and debugging

1. For missing homepage cards, inspect the level-specific Network request, then `response.data`, exact `level`, and the matching list key. Missing backend `ancestors` should never be required again.
2. For the wrong category detail screen, inspect `GET /categories/:slug` first. The screen follows level, not the child's parent relationship or whether products exist. Then inspect only the selected children/products request.
3. For product filtering, inspect the general catalog category radio value: it must be the normalized MongoDB ID. Category detail controls must keep category selection hidden and use the canonical slug base URL.
4. For images, inspect `image.url`, existing Next image host configuration, and image response status. The adaptive grid maps all records; visual gaps are not caused by slicing results.
5. For tree HTTP 500, inspect backend logs/data separately. Do not add invented frontend APIs or turn flat child IDs into fabricated nested objects.
6. To add a public field, update category types and normalization only if translation/defaults are necessary; then update the actual card/hero/menu consumer. Update both flat/tree shapes where relevant.
7. To consume another allowed category flow, call the shared service or existing hook and include request params in its query key. Do not create component-level Axios calls or reuse the root-list key for a different level.
8. To change card layout, change CategoryGrid's default or provide a caller-specific class. Keep complete-result mapping, image/name/count behavior, and mobile overflow checks.
9. Re-run regression, type, browser, and build checks after changing response mapping or routing. The installed Next 16.2.12 guides in `node_modules/next/dist/docs/` are the reference for this project's App Router conventions.

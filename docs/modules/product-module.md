# Product Module: Canonical Contract and Workflow

> **Status:** Historical Website Client reference; superseded for variant/cart/checkout behavior<br>
> **Implementation audited:** 24 August 2026<br>
> **Scope:** `website/client`

> Read [the verified Product workflow audit](../frontend-product-workflow-audit.md) for the current implementation, migration, test results, and actual Orders contract. The historical descriptions below include earlier SKU-based Orders assumptions and selector/persistence behavior that do not describe the current workflow.

This document describes the Product module as it is implemented in the Website Client. It is a contract reference, not a proposal. Where an upstream system is mentioned, this document describes only the boundary visible to this repository.

## 1. Module overview

The Product module lets visitors discover products, filter and search the catalog, inspect one product, choose an active variant, enter server-enabled customization, add a normalized item to the cart, and submit that item during checkout.

Four applications participate in the wider product lifecycle:

- **Dashboard Client** is the administrative user interface through which product data is managed.
- **Dashboard Server** validates administrative writes and persists them in MongoDB.
- **Website Server** owns the public storefront API. Its response contract is the canonical contract consumed by this repository.
- **Website Client** renders the catalog and product experience from that public contract. It does not normalize an older product shape or maintain aliases for former fields.

The Website Server contract is canonical for this client because it is the Website Client's direct runtime boundary. Dashboard and database representations may contain implementation details that are neither exposed nor safe to depend on here. Public API types, services, rendering, cart snapshots, and checkout mapping must therefore follow the Website Server response.

```mermaid
flowchart TD
    DC[Dashboard Client] -->|administrative requests| DS[Dashboard Server]
    DS -->|validated writes| DB[(MongoDB)]
    DB -->|product reads| WS[Website Server]
    WS -->|canonical public Product contract| WC[Website Client]
    WC -->|order request with productId, optional variantSku, quantity, customization| WS
```

This repository does not directly call the Dashboard Server or MongoDB. The exact administration and persistence schemas are outside this module's client-side contract.

## 2. Folder structure

Product behavior is intentionally split by responsibility rather than placed under one directory.

```text
src/
├── app/
│   ├── products/
│   │   ├── page.tsx
│   │   └── [slug]/
│   │       ├── page.tsx
│   │       ├── product-data.ts
│   │       ├── loading.tsx
│   │       ├── error.tsx
│   │       └── not-found.tsx
│   ├── search/
│   └── categories/[slug]/
├── components/
│   ├── product/
│   └── home/
│       ├── ProductShelf/
│       └── FeaturedProducts/
├── services/
│   ├── api/
│   ├── product/
│   └── category/
├── hooks/
│   ├── product/
│   └── category/
├── features/
│   ├── products/
│   ├── cart/
│   └── checkout/
├── lib/
│   ├── catalog-query.ts
│   └── queryKeys.ts
├── store/
│   └── provider.tsx
└── types/
    ├── product.ts
    ├── pagination.ts
    └── cart.ts
```

### `src/app/products/`

`page.tsx` is the server-rendered catalog page. It parses URL query parameters, fetches products and categories in parallel, renders filters and sorting, and passes each canonical `Product` to `ProductCard`. The route has segment-level loading and error UIs.

### `src/app/products/[slug]/`

`page.tsx` is the product-detail Server Component and metadata producer. `product-data.ts` wraps the detail fetch in React `cache`, allowing metadata generation and page rendering to share the request during one server render. The route also supplies loading, error, and not-found UIs.

### `src/app/search/`

The search page is a Server Component. It maps the public `q` URL parameter to the list API's `search` parameter, fixes the page size at 24, and renders the shared grid and pagination components. There is no separate Website Client search service or endpoint.

### `src/app/categories/[slug]/`

The category detail page loads category metadata, child categories, and the category-specific product endpoint. It reuses catalog query parsing, filters, sorting, grid, and pagination. Category lookup failures with HTTP 404 use the category not-found route.

### `src/components/product/`

This is the storefront Product UI:

- `ProductListing/`: filters, sorting, grid, and URL-driven pagination.
- `ProductGallery/`: `ProductHero` owns variant/customization state; `ProductGallery` owns the selected image index.
- `ProductInfo/`: name, category, rating, price, availability, SKU, tags, add-to-cart action, and mobile CTA.
- `VariantSelector/`: dynamically derives option groups and matches active variants.
- `Customization/`: renders both interactive customization inputs and a read-only details/capabilities section.
- `RelatedProducts/`: server-fetches and renders related cards, or renders nothing on an empty/error result.
- `Description/`, `Price/`, `Availability/`, `DeliveryInfo/`, `TrustBadges/`, and `StickyMobileCTA/`: focused detail-page presentation.

### `src/components/home/`

`ProductShelf/` uses client-side React Query hooks for featured and new-arrival shelves, plus skeleton and retry states. `ProductCard` is the shared catalog card. It sorts images, uses the first active variant price when available, and links to the detail route. `FeaturedProducts/` composes the featured home section.

### `src/services/product/`

`product.service.ts` is the typed Website Server boundary for list, detail, featured, new-arrival, and related-product requests. It delegates transport concerns to the shared Axios client and accepts an `AbortSignal` through `RequestOptions`.

### `src/services/api/`

This folder defines endpoint paths, success/error envelope types, the configured Axios instance, authentication attachment, request logging, and error normalization. All Product services use this shared layer.

### `src/services/category/`

`category.service.ts` includes `getCategoryProducts`. Product results remain canonical `Product` objects; only category objects are normalized from backend IDs into client category IDs.

### `src/hooks/product/` and `src/hooks/category/`

These client hooks wrap service calls in TanStack Query, use stable keys from `src/lib/queryKeys.ts`, forward query cancellation signals, and preserve each service's inferred response type. Current App Router catalog/detail pages fetch on the server; home shelves and other client consumers use these hooks.

### `src/features/products/`

`product-customization.storage.ts` defines the browser draft shape and read/write/clear operations for per-product customization. This draft is separate from the server's capability flags.

### `src/features/cart/`, `src/features/checkout/`, and `src/store/`

The cart feature converts a canonical Product into a small validated `CartItem`, manages Redux state, validates restored snapshots, and persists them. `store/provider.tsx` hydrates from and writes to local storage; it also clears a product's customization draft after the last cart line for that product disappears. Checkout maps cart lines to the order request and clears the cart after success.

### `src/lib/`

`catalog-query.ts` validates catalog query strings and creates API parameters. `queryKeys.ts` creates cache keys for product and category queries.

### `src/types/`

`product.ts` is the canonical Product model used by the Website Client. `pagination.ts` defines list payloads. `cart.ts` defines deliberately smaller cart snapshots; a cart line is not a copy of the full Product.

## 3. Canonical Product contract

The implementation in `src/types/product.ts` is:

```ts
export interface Product {
  _id: string;
  productId: string;
  name: string;
  slug: string;
  shortDescription?: string;
  longDescription?: string;
  category: string;
  images: ProductImage[];
  variants: ProductVariant[];
  attributes: ProductAttribute[];
  customization: ProductCustomization;
  pricing: number;
  seo: ProductSeo;
  tags: string[];
  ratings: ProductRating;
  reviewCount: number;
  isAvailable: boolean;
  isFeatured: boolean;
  createdAt: string;
  updatedAt: string;
}
```

| Field              | Type                   | Required | Description                                                                                                      |
| ------------------ | ---------------------- | :------: | ---------------------------------------------------------------------------------------------------------------- |
| `_id`              | `string`               |   Yes    | MongoDB identifier. Required for a valid Product, React keys, and related-product lookup.                        |
| `productId`        | `string`               |   Yes    | Stable public/cross-system identifier. Cart and customization identity prefer this identifier.                   |
| `name`             | `string`               |   Yes    | Display name and SEO-title fallback.                                                                             |
| `slug`             | `string`               |   Yes    | URL-safe detail-route identifier used at `/products/{slug}`.                                                     |
| `shortDescription` | `string`               |    No    | Product summary and metadata-description fallback.                                                               |
| `longDescription`  | `string`               |    No    | Full description rendered below the hero.                                                                        |
| `category`         | `string`               |   Yes    | Category label shown in Product info. Filtering sends a category string to the list API.                         |
| `images`           | `ProductImage[]`       |   Yes    | Gallery/card/metadata images ordered by ascending `position`. May be empty.                                      |
| `variants`         | `ProductVariant[]`     |   Yes    | Purchasable options. May be empty for a base-price product.                                                      |
| `attributes`       | `ProductAttribute[]`   |   Yes    | Descriptive attribute rows shown in the detail section. These do not drive variant selection.                    |
| `customization`    | `ProductCustomization` |   Yes    | Server-provided capability flags controlling which customization controls render.                                |
| `pricing`          | `number`               |   Yes    | Base price and fallback when no selected variant provides a price.                                               |
| `seo`              | `ProductSeo`           |   Yes    | Optional SEO values contained in a required object.                                                              |
| `tags`             | `string[]`             |   Yes    | Display tags and metadata-keyword fallback.                                                                      |
| `ratings`          | `ProductRating`        |   Yes    | Aggregate rating data.                                                                                           |
| `reviewCount`      | `number`               |   Yes    | Review count rendered with the average.                                                                          |
| `isAvailable`      | `boolean`              |   Yes    | Product-level purchase gate and unavailable indicator.                                                           |
| `isFeatured`       | `boolean`              |   Yes    | Featured designation from the canonical response. Featured shelves are fetched through their dedicated endpoint. |
| `createdAt`        | `string`               |   Yes    | Server timestamp string.                                                                                         |
| `updatedAt`        | `string`               |   Yes    | Server timestamp string.                                                                                         |

Former names are not part of this interface. They must not be accepted, normalized, or emitted by new Product code. See [Removed legacy features](#18-removed-legacy-features) for the migration-only mapping.

## 4. Nested schemas

### ProductImage

```ts
interface ProductImage {
  url: string;
  altText?: string;
  position: number;
}
```

| Field      | Type     | Required | Description                                                         |
| ---------- | -------- | :------: | ------------------------------------------------------------------- |
| `url`      | `string` |   Yes    | Image source consumed by `next/image`.                              |
| `altText`  | `string` |    No    | Accessible description. Components fall back to product-based text. |
| `position` | `number` |   Yes    | Sole ordering value. Lower values appear first.                     |

Images are copied and sorted by ascending `position`; the lowest-position image becomes the default card image, initial product image, cart snapshot image, and Open Graph image. The second becomes the card hover image. No boolean primary marker is consulted.

A selected variant image that is absent from `images` is inserted into the gallery with synthetic position `-1`, making it the first displayed image. If it already exists, the existing image keeps its canonical position. If neither product nor variant has an image, the gallery uses `/images/utils/no-image.jpg`.

### ProductVariant

```ts
interface ProductVariant {
  _id?: string;
  sku: string;
  name: string;
  attributes: Record<string, string>;
  price?: number;
  imageUrl?: string;
  isActive: boolean;
}
```

| Field        | Type                     | Required | Description                                                                 |
| ------------ | ------------------------ | :------: | --------------------------------------------------------------------------- |
| `_id`        | `string`                 |    No    | Optional variant database identifier; not used for selection/cart identity. |
| `sku`        | `string`                 |   Yes    | Variant identity stored in drafts, cart lines, and checkout requests.       |
| `name`       | `string`                 |   Yes    | Variant display name returned by the public API.                            |
| `attributes` | `Record<string, string>` |   Yes    | Dynamic option key/value pairs, such as `{ "size": "8 X 6" }`.              |
| `price`      | `number`                 |    No    | Variant price; falls back to Product `pricing` when absent.                  |
| `imageUrl`   | `string`                 |    No    | Optional image selected with the variant.                                   |
| `isActive`   | `boolean`                |   Yes    | Only active variants may be selected or added.                              |

Each variant has one effective price. There is no client-side strike-through or discount comparison price; this avoids competing price sources and keeps display, cart, and checkout calculations aligned.

### ProductAttribute

```ts
interface ProductAttribute {
  name: string;
  values: string[];
}
```

`name` and `values` are required. These are descriptive product facts rendered as rows in the lower “Customization” details section. Variant option controls are generated from `ProductVariant.attributes`, not this array.

### ProductCustomization

```ts
interface ProductCustomization {
  text: boolean;
  images: boolean;
  spotifyLink: boolean;
}
```

All three flags are required. They are capabilities, not shopper-entered values:

- `text` renders a required textarea with a 250-character UI limit.
- `images` renders an image-file input accepting JPEG, PNG, WebP, or GIF and stores a data URL preview.
- `spotifyLink` renders a URL input validated against Spotify track or playlist URLs.

When all flags are false, interactive customization is absent. Enabled capabilities also appear as “Available” rows in the detail section.

### ProductSEO

The TypeScript name is `ProductSeo`:

```ts
interface ProductSeo {
  title?: string;
  description?: string;
  keywords: string[];
  canonicalUrl?: string;
}
```

The object is required on Product; `keywords` is a required array and the other members are optional. Title falls back to `product.name`, description to `product.shortDescription`, and keywords to `product.tags` when the keywords array is empty. `canonicalUrl` creates a canonical alternate only when present.

### ProductRating

```ts
interface ProductRating {
  average: number;
  distribution: Record<string, number>;
}
```

`average` and `distribution` are required. The current UI displays `average` (one decimal place) and `reviewCount`. It does not render the distribution, but retaining the complete canonical aggregate allows future rating-detail UI without changing the contract.

## 5. API integration

All URLs below are relative to `env.apiUrl`. Every request is `GET`, has no body, accepts JSON, includes credentials, and may receive a Firebase bearer token in the browser. Path segments are encoded.

The shared successful envelope is:

```ts
interface ApiResponse<T> {
  success: true;
  timestamp: string;
  data: T;
  message?: string;
  meta?: unknown;
}
```

Pagination is exactly:

```ts
interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface PaginatedResponse<T> {
  products: T[];
  pagination: Pagination;
}
```

### Product list

- **URL:** `/products`
- **Method:** `GET`
- **Query:** `page?`, `limit?`, `category?`, `search?`, `sort?`, `minPrice?`, `maxPrice?`, `rating?`, `available?`
- **Sort values:** `newest`, `price_asc`, `price_desc`, `rating`
- **Purpose:** complete catalog, filtered catalog, and keyword search

```json
{
  "success": true,
  "timestamp": "<server timestamp>",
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

### Product detail

- **URL:** `/products/{slug}`
- **Method:** `GET`
- **Request:** encoded slug path parameter; no query/body
- **Response data:** one `Product`
- **Purpose:** product detail and metadata

```json
{
  "success": true,
  "timestamp": "<server timestamp>",
  "data": { "_id": "<MongoDB id>", "name": "<product name>", "slug": "<slug>" }
}
```

The abbreviated `data` above is a complete canonical Product at runtime, with every required field documented in section 3.

### Related products

- **URL:** `/products/related/{productId}`
- **Method:** `GET`
- **Path identifier actually supplied:** the current product's `_id`
- **Query:** `limit?` (the detail page sends `4`)
- **Response data:** `Product[]`
- **Purpose:** detail-page recommendations

```json
{
  "success": true,
  "timestamp": "<server timestamp>",
  "data": []
}
```

Despite the endpoint/service parameter name `productId`, `RelatedProducts` passes the MongoDB `_id`. This is distinct from the cart's `productId || _id` identity rule.

### Featured products

- **URL:** `/products/featured`
- **Method:** `GET`
- **Query:** `limit?`
- **Response data:** `Product[]`
- **Purpose:** featured home shelf and application prefetch

Its response has `Product[]` directly inside the shared envelope's `data`, with no pagination. The homepage and prefetch both send `limit=8` and share a query key.

### New arrivals

- **URL:** `/products/new-arrivals`
- **Method:** `GET`
- **Query:** `limit?`
- **Response data:** `Product[]`
- **Purpose:** new-arrival home shelf and application prefetch

Its response has `Product[]` directly inside the shared envelope's `data`, with no pagination. The homepage and prefetch both send `limit=8` and share a query key.

### Search

- **URL:** `/products?search={term}&page={page}&limit=24`
- **Method:** `GET`
- **Website route:** `/search?q={term}&page={page}`
- **Response data:** `PaginatedResponse<Product>`
- **Purpose:** search results

There is no `/search` API endpoint. The page trims the term, limits it to 100 characters, renames `q` to `search`, and does not call the API for an empty query.

### Category products

- **URL:** `/categories/{slug}/products`
- **Method:** `GET`
- **Query:** `page?`, `limit?`, `search?`, `sort?`, `minPrice?`, `maxPrice?`, `rating?`, `available?`
- **Response data:** `PaginatedResponse<Product>`
- **Purpose:** products belonging to one category route

Category is expressed by the encoded path slug, so this request does not include a category query parameter.

Catalog and category lists include pagination metadata. Featured, new-arrival, and related endpoints return bounded Product arrays inside the shared response envelope.

## 6. API service layer

`productService` calls the shared Axios instance and returns the Axios response; consumers therefore unwrap successful data as `response.data.data`.

```ts
getProductBySlug(slug: string, options: RequestOptions = {}) {
  return apiClient.get<ApiResponse<Product>>(
    ENDPOINTS.PRODUCT_BY_SLUG(slug),
    { signal: options.signal },
  );
}
```

Axios is configured once with the Website Server base URL, timeout, credentials, and JSON headers. Browser requests asynchronously attach a Firebase ID token when available. Development requests are logged. TanStack Query hooks pass their cancellation signal into every service method.

The response interceptor converts transport/server failures to the local `ApiError` class. It preserves status, a stable code when the payload provides one, the original parsed details, and cancellation state. A future unauthorized-state handler is present but intentionally does nothing today.

Each endpoint has its own generic response type because payloads genuinely differ:

- list and category products: `ApiResponse<PaginatedResponse<Product>>`
- detail: `ApiResponse<Product>`
- featured, new arrivals, and related: `ApiResponse<Product[]>`

This typing prevents consumers from accidentally treating a bare array as a page or skipping the `products` wrapper on paginated endpoints.

## 7. Product listing workflow

```mermaid
sequenceDiagram
    participant U as URL / User
    participant P as Products Server Component
    participant S as productService
    participant A as Website Server API
    participant C as ProductCard
    U->>P: search params
    P->>P: validate and normalize query
    par catalog and categories
        P->>S: getProducts(params)
        S->>A: GET /products
    and
        P->>A: GET /categories
    end
    A-->>S: success envelope + page
    S-->>P: Axios response
    P->>C: canonical Product per result
    C-->>U: sorted image, price, availability, rating
```

The `/products` page accepts `search`, `category`, `rating`, `available`, `minPrice`, `maxPrice`, `sort`, and `page`. It trims search to 100 characters, accepts non-negative prices, restricts rating to 1–5, recognizes availability only when its string is `true`, floors/clamps page to at least 1, defaults sorting to `newest`, and always sends `limit: 24`.

Filters and sorting update the URL through client components and remove `page`, returning a changed query to page 1. Pagination preserves other parameters. Because the page is a Server Component, URL navigation triggers a new server fetch. An empty page renders a clear-filters state.

`ProductCard` sorts images by position, uses the first image and optional second hover image, and prioritizes the first four cards. Card price is the first active variant's price or `product.pricing`. A separate card cart button exists: variant products link to detail to choose options; variant-free, available products can be added directly.

Search follows the same service flow with the list endpoint. Category pages follow it through `categoryService.getCategoryProducts` and omit the category filter because category identity is in the path.

## 8. Product detail workflow

```mermaid
flowchart TD
    Slug[Encoded route slug] --> SC[Product Server Component]
    SC --> Cache[React cache: getProduct]
    Cache --> API[GET /products/slug]
    API --> Product[Canonical Product]
    Product --> Hero[Client ProductHero]
    Hero --> Gallery[Gallery state]
    Hero --> Variant[Variant state]
    Hero --> Draft[Customization draft]
    Variant --> Cart[Validated CartItem]
    Draft --> Cart
    Product --> Related[RelatedProducts in Suspense]
```

1. Next.js supplies `params` as a Promise; the page awaits it and reads `slug`.
2. `getProduct`, wrapped in React `cache`, calls `getProductBySlug` and unwraps `response.data.data`.
3. `loadProduct` maps only `ApiError.code === "PRODUCT_NOT_FOUND"` to `notFound()`. A response lacking `_id` also calls `notFound()`.
4. Other failures propagate to `error.tsx`. Route transitions use `loading.tsx`; the detail page itself streams related products behind a `Suspense` skeleton.
5. The server renders the main Product sections. `ProductHero` becomes the client state boundary for gallery, variant, customization, and add-to-cart interaction.
6. The first active variant is the initial variant. A browser draft may restore a different still-active SKU after hydration.
7. Related products are fetched on the server with the Product `_id` and `limit: 4`. Failure or an empty array silently omits the section.

Metadata uses the same cached product loader. Metadata failure returns `{ title: "Product" }`; the page request itself still follows its normal not-found/error behavior.

## 9. Product gallery

`ProductGallery` creates a sorted, memoized gallery and owns a numeric `active` index initialized to zero. `position` is the only ordering mechanism for canonical product images.

- The lowest `position` is initially visible.
- Thumbnails appear only for two or more images, horizontally scroll when needed, and expose tab semantics.
- Clicking a thumbnail changes `active`; left/right arrow keys on a thumbnail move within clamped bounds.
- On touch devices, a horizontal swipe over 45 pixels moves one image backward or forward.
- Desktop hover slightly zooms the active main image. All breakpoints show an image counter.
- Only the first rendered image has Next Image `priority`; responsive `sizes` are supplied.

When variant selection changes to a variant with `imageUrl`, `ProductHero` changes `galleryImage`. Its `key` remounts `ProductGallery`, resetting `active` to zero. A unique variant image is inserted at position `-1`; an image already in the canonical list follows its existing position.

## 10. Dynamic variant system

Variant controls come only from the keys and values in `variant.attributes`. No product-specific option names are hard-coded.

```json
{
  "sku": "FRAME-8X6",
  "attributes": {
    "size": "8 X 6"
  },
  "price": 799,
  "isActive": true
}
```

This creates a group labelled `Size` with a displayed value `8 × 6`. Hyphens/underscores in attribute names become spaces, words are title-cased, and `x` separators in values are displayed as a multiplication sign.

For multiple attribute groups, all distinct keys across all variants become fieldsets. Values are deduplicated across variants. When the shopper changes one value, the selector:

1. copies the selected variant's attributes;
2. replaces the changed attribute;
3. searches active variants for a full match across every discovered attribute name;
4. if no full match exists, falls back to the first active variant matching that changed attribute;
5. disables the value if neither match exists.

```mermaid
flowchart TD
    V[All variants] --> K[Collect unique attribute keys]
    K --> G[Render one option group per key]
    Click[Shopper chooses a value] --> Requested[Merge value into current attributes]
    Requested --> Full{Active full combination exists?}
    Full -->|Yes| Select[Select matching variant]
    Full -->|No| Partial{Active variant matches changed value?}
    Partial -->|Yes| Select
    Partial -->|No| Disabled[Option disabled]
    Select --> Price[Update displayed price]
    Select --> SKU[Update displayed/stored SKU]
    Select --> Image[Update gallery when imageUrl exists]
    Select --> Draft[Autosave selectedVariantSku]
```

Inactive variants contribute attribute names and visible values, but are never returned as selectable matches. The first active variant is selected initially. Products with a non-empty variants array but no active variant cannot be purchased. Products with no variants render no selector, use `pricing`, omit `variantSku`, and can be added directly from a card.

## 11. Customization system

The Website Server controls available UI through the required capability object:

```json
{
  "customization": {
    "text": true,
    "images": true,
    "spotifyLink": false
  }
}
```

The example renders message and image controls but no Spotify control. The entered draft is a separate client type:

```ts
interface StoredProductCustomization {
  selectedVariantSku: string;
  message: string;
  spotifyLink: string;
  uploadedImage: string | null;
}
```

The browser storage key is exactly:

```text
product-customization-{productId}
```

Here `productId` means `product.productId || product._id`.

On hydration, `ProductHero` reads and type-checks individual stored fields. It restores the saved variant only if that SKU still identifies an active canonical variant; otherwise it uses the first active variant. After restoration, every state change autosaves the complete draft. Storage/JSON failures are non-fatal and only logged in development.

Reset removes the draft key and resets entered fields while retaining the currently selected SKU. Image input is read with `FileReader` into a data URL; no upload API is called at this stage. Spotify URLs must use HTTPS, optional `open.`, the `spotify.com` host, and a `track` or `playlist` path. The current Add to Bag function does not block on an empty required message or an invalid Spotify value; the inputs communicate those constraints in the browser UI.

Adding to cart copies message, Spotify URL, and uploaded image into the cart line. It does not clear the draft immediately. When all cart lines for a product disappear—by removal, quantity decrement to zero, clearing the cart, or successful checkout—the store provider removes that product's customization key. If another variant line for the same product remains, the draft remains.

## 12. Cart integration

The cart receives a normalized `CartItem`, not the complete Product:

```ts
interface CartItem {
  productId: string;
  variantSku?: string;
  quantity: number;
  product: { name: string; slug: string; image?: string; price: number };
  selectedVariant?: {
    sku: string;
    name?: string;
    attributes: Record<string, string>;
    price?: number;
    imageUrl?: string;
  };
  customization: {
    message: string;
    spotifyLink: string;
    image: string | null;
  };
}
```

`createCartItem` rejects a product when `_id` is missing, the product is unavailable, a required variant is absent, or the selected variant is inactive. It chooses identity as `productId || _id`, quantity `1`, selected-variant price/image when present, and otherwise base price/lowest-position image.

Cart line identity is `${productId}::${variantSku ?? ""}`. Adding the same product/variant increments quantity (maximum 99) and refreshes its snapshots/customization. Different variants become different lines. Customization does not participate in line identity, so adding the same product/variant again replaces that line's customization rather than creating another customized line.

Redux is persisted to local storage under `hhk-cart` as:

```json
{
  "version": 1,
  "items": []
}
```

Hydration rejects malformed snapshots, mismatched variant SKU snapshots, and invalid quantities/prices; duplicates are merged and clamped to 99.

At checkout, each cart line becomes an order item with the implemented request fields:

```ts
{
  productId: item.productId,
  ...(item.variantSku ? { variantSku: item.variantSku } : {}),
  quantity: item.quantity,
  customization: item.customization,
}
```

The checkout request is the first server mutation containing shopper customization. On success, checkout clears the cart; persistence then writes the empty cart and clears the now-unreferenced customization drafts.

## 13. Error handling

The shared parser deliberately accepts the currently encountered server variations rather than assuming one stricter envelope:

```ts
interface ApiErrorPayload {
  success?: false;
  message?: string | string[];
  error?: string | { code?: string; message?: string };
  code?: string;
  statusCode?: number;
  [key: string]: unknown;
}
```

For example, the parser supports a nested form:

```json
{
  "success": false,
  "error": {
    "code": "PRODUCT_NOT_FOUND",
    "message": "Product not found"
  }
}
```

It also supports a top-level `code`, top-level string/array `message`, or string `error`. `parseApiError` creates `ApiError` with `status`, `code`, `details`, and `isCanceled`. Network/non-Axios failures receive a safe fallback message.

### Product-specific supported codes

| Code                | Current Product UI behavior                                                   |
| ------------------- | ----------------------------------------------------------------------------- |
| `PRODUCT_NOT_FOUND` | Product detail calls Next.js `notFound()` and renders `[slug]/not-found.tsx`. |

That is the complete set of Product-specific codes on which this repository currently branches. Other list/detail failures propagate to their route error boundary. Home shelves render a retry panel. Related-product failures are caught and the section is omitted. Category detail uses HTTP status `404`, rather than a Product code, for its not-found behavior. Request cancellation is recorded by `ApiError` for query consumers.

Client-side purchase failures do not use API codes: unavailable/missing variants are blocked with a toast, malformed persisted lines are silently discarded (with development logs), and empty results render dedicated empty states.

## 14. SEO

Product detail metadata is generated on the server:

| Metadata               | Canonical source               | Fallback           |
| ---------------------- | ------------------------------ | ------------------ |
| Title                  | `seo.title`                    | `name`             |
| Description            | `seo.description`              | `shortDescription` |
| Keywords               | non-empty `seo.keywords`       | `tags`             |
| Canonical URL          | `seo.canonicalUrl`             | omitted            |
| Open Graph title       | `seo.title`                    | `name`             |
| Open Graph description | `seo.description`              | `shortDescription` |
| Open Graph image       | lowest-position `images` entry | empty image array  |

If metadata loading throws for any reason, the metadata function returns the generic title `Product`. The catalog and search pages use static route metadata.

## 15. Performance optimizations

Implemented optimizations include:

- **Server Components:** catalog, search, category, detail, and related products fetch/render primarily on the server, reducing browser data orchestration.
- **Parallel fetching:** the catalog fetches products/categories together; category detail fetches children/products together.
- **Request memoization:** React `cache` shares the product detail request between metadata and page rendering during a server render.
- **Streaming boundary:** related products render inside `Suspense` with a dedicated skeleton.
- **Route states:** products, search, categories, and detail routes have loading skeletons and error boundaries.
- **Image optimization:** product/card images use `next/image`, responsive `sizes`, fill layouts, and selective priority. Only uploaded data-URL previews use `unoptimized`.
- **Pagination:** catalog/search/category pages fetch 24 products per page.
- **Client query caching:** product hooks use TanStack Query keys and cancellation. App initialization prefetches featured products and new arrivals after a successful health check.
- **Derived-state memoization:** gallery assembly and the rating accessibility label use memoization.
- **Dynamic checkout loading:** the global checkout modal is imported dynamically by the app provider.

The current Product images are not explicitly configured with a `loading` prop; non-priority `next/image` instances use framework behavior. Product detail's interactive hero is a Client Component because browser persistence and selection state require it.

## 16. Current Product workflow

```mermaid
flowchart TD
    Open[Open catalog, category, search, or home shelf] --> List[Receive canonical Product list]
    List --> Browse[View cards ordered by image position]
    Browse --> Filter[Search, filter, sort, or paginate]
    Filter --> List
    Browse --> Detail[Open /products/slug]
    Detail --> Load[Server loads Product and metadata]
    Load --> Choose{Variants exist?}
    Choose -->|Yes| Active[Select an active attribute combination]
    Choose -->|No| Base[Use base pricing]
    Active --> Customize[Enter enabled customization]
    Base --> Customize
    Customize --> Add[Validate and add normalized CartItem]
    Add --> Persist[Redux + hhk-cart localStorage]
    Persist --> Review[Review quantities and lines]
    Review --> Checkout[Submit productId, optional variantSku, quantity, customization]
    Checkout --> Success[Clear cart and orphaned customization drafts]
```

1. A visitor enters via the full catalog, a category, search, featured shelf, or new-arrival shelf.
2. The relevant service returns canonical Products. Cards show ordered imagery, effective starting price, availability, and rating.
3. URL-driven filters/sort/page trigger a new server-rendered result page. Search translates `q` to the list API's `search` query.
4. A card opens the slug route. Variant-free products may also be added directly through `ProductCardCartButton` where that button is composed.
5. Detail data and metadata share a cached server request. Missing products use the not-found UI; failures use the error UI.
6. The hero initializes the first active variant, then restores a valid locally saved SKU and customization after hydration.
7. Variant choice updates price, SKU, gallery, and the autosaved draft. Only server-enabled customization controls appear.
8. Add to Bag validates availability/variant state, creates a snapshot, adds/merges it in Redux, shows a success toast, and opens the cart drawer.
9. The provider persists the versioned cart. The visitor can change quantity up to 99, remove lines, or clear the cart.
10. Checkout maps every line to the order contract. After a successful order it clears the cart, which also leads to cleanup of per-product drafts no longer referenced by cart lines.

## 17. Important business rules

1. The Website Server Product response is the Website Client's canonical contract; no legacy normalization layer exists.
2. `_id` is the required MongoDB identifier. `productId`, when supplied, is the preferred stable cart/customization identifier; otherwise `_id` is the fallback.
3. Related-product lookup currently sends `_id`, regardless of `productId`.
4. Ascending `position` is the only canonical image ordering rule; the lowest position is the default image.
5. A unique selected-variant image is temporarily prepended to the detail gallery with synthetic position `-1`.
6. Only active variants may be selected or added. The first active variant is the default.
7. Any product with variants requires a selected active variant. A variant-bearing product with none active is not purchasable.
8. Products without variants use `pricing`, have no `variantSku`, and may be added directly.
9. Variant attributes drive option groups; Product attributes are descriptive rows only.
10. A selected variant controls effective price, SKU, and optional gallery/cart image.
11. Product availability is a separate product-level purchase gate.
12. The server capability object controls which customization inputs render.
13. Customization drafts stay in the browser during browsing and enter server communication only with checkout.
14. Cart identity is product ID plus variant SKU, not customization. Re-adding that identity replaces its customization and increments quantity.
15. Quantity is clamped from 1 through 99. Decrementing one to zero removes the line.
16. Removing the last cart line for a product clears that product's saved customization; remaining variant lines preserve it.
17. Product cards and totals use variant price when a variant snapshot exists, otherwise the base price. No savings are currently calculated (`selectCartSavings` returns `0`).

## 18. Removed legacy features

The following names appear here only as a migration record. They are absent from the canonical Product interfaces and must not be reintroduced through client normalization.

| Removed          | Canonical replacement                                                           | Migration meaning                                                            |
| ---------------- | ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `compareAtPrice` | `price` for a variant; `pricing` for the Product base price                     | A single effective price eliminates ambiguous discount/display calculations. |
| `specifications` | No field; use `attributes` only for the implemented descriptive attribute model | The former parallel specification model was removed.                         |
| `isPrimary`      | `position`                                                                      | Deterministic numeric ordering replaces a special primary-image flag.        |
| `customizations` | `customization`                                                                 | One required capability object controls the UI.                              |
| `spotify_link`   | `spotifyLink`                                                                   | The canonical contract uses consistent camelCase naming.                     |

Migration code must update producers to emit the canonical shape. The Website Client should not accept both old and new shapes because doing so hides contract drift and makes the canonical boundary unenforceable.

## 19. Developer checklist

When changing Product behavior:

- [ ] Confirm the Website Server contract first; do not infer it from Dashboard or database models.
- [ ] Update `src/types/product.ts`, including nested required/optional status.
- [ ] Update the exact generic response type in `src/services/product/product.service.ts` or `src/services/category/category.service.ts`.
- [ ] Update endpoint definitions only when the Website Server route actually changes.
- [ ] Review server consumers: catalog, search, category detail, Product detail, metadata, and related products.
- [ ] Review client/query consumers and `src/lib/queryKeys.ts` if request parameters change.
- [ ] Review `ProductCard`, `ProductHero`, `ProductGallery`, `ProductInfo`, and `VariantSelector` for display/selection impact.
- [ ] Review customization capability flags, draft validation, reset, autosave, and restoration.
- [ ] Review `createCartItem`, cart snapshot validation, line identity, totals, and checkout mapping.
- [ ] Preserve image ordering exclusively through `position`.
- [ ] Preserve active-variant and product-availability purchase gates.
- [ ] Add/update loading, empty, not-found, and error behavior where relevant.
- [ ] Add/update metadata fallbacks when SEO fields change.
- [ ] Add/update focused tests for contract, services, variants, storage, cart, and checkout behavior.
- [ ] Run `npm run typecheck`, `npm run lint`, and relevant tests/build checks.
- [ ] Update this document in the same change.
- [ ] Search for removed Product names and eliminate any use outside this migration table.

## 20. Verification report

This document was produced by auditing the implementation areas listed below.

| Area                                      | Verified implementation                                                                                                 |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Current API contract                      | `src/types/product.ts`, `src/types/pagination.ts`, `src/services/api/types.ts`                                          |
| Endpoint URLs and response handling       | `src/services/api/endpoints.ts`, `src/services/product/product.service.ts`, `src/services/category/category.service.ts` |
| Axios and error normalization             | `src/services/api/api.ts`, `src/services/api/errors.ts`                                                                 |
| Folder/routes                             | `src/app/products`, `src/app/search`, `src/app/categories/[slug]`, Product component/service/hook/feature folders       |
| Listing, search, category filtering       | Product/search/category pages, filters, sorting, pagination, `src/lib/catalog-query.ts`                                 |
| Gallery ordering and interactions         | `ProductHero.tsx`, `ProductGallery.tsx`, `ProductCard.tsx`, `sortProductImages`                                         |
| Dynamic variants                          | `VariantSelector.tsx`, `ProductInfo.tsx`, `ProductHero.tsx`                                                             |
| Customization and browser persistence     | `CustomizationInputs.tsx`, `Customization.tsx`, `product-customization.storage.ts`                                      |
| Cart integration                          | `cart-item.ts`, `cart-slice.ts`, `cart-storage.ts`, `store/provider.tsx`                                                |
| Checkout mapping                          | `CheckoutModal.tsx`                                                                                                     |
| SEO, loading, not-found, related products | Product detail route files and `RelatedProducts.tsx`                                                                    |
| Removed legacy names                      | Canonical Product types and repository Product-code search; no compatibility normalization is present                   |

### Audit conclusions

- The canonical Product type is consumed directly; Product services do not reshape it.
- List-like endpoints are not uniform: catalog/category results are paginated, detail is one Product, and featured/new/related are Product arrays inside the shared envelope.
- Search is a mode of `/products`, not a separate API.
- Image `position`, active variant state, server customization capabilities, and `productId || _id` identity are the central cross-layer rules.
- Product detail uses server fetching and metadata, with a focused client island for gallery, variants, drafts, and cart interaction.
- Browser persistence has two distinct stores: per-product draft keys and the versioned `hhk-cart` snapshot. Checkout is the point at which customization reaches the Website Server.
- The only Product-specific error code explicitly handled by the current Website Client is `PRODUCT_NOT_FOUND`; all other Product request failures use contextual error/retry/omission behavior.

In summary, the Website Client is a direct typed consumer of the Website Server's canonical Product contract. Server Components own public catalog/detail retrieval and SEO, client components own transient interaction and local persistence, Redux owns cart state, and checkout emits a compact order item rather than leaking the full Product document.

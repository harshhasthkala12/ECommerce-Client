# Product → Variant → Customization → Cart → Checkout audit

Implementation verified on 17 September 2026. This report covers the Website Client, the checked-in Website Server contract, and the deployed public API schema. Backend code and APIs were not modified.

## Result and remaining contract blocker

The selected SKU now drives the product interaction state, variant image and price, cart snapshot, persistent cart, and checkout summary. Drafts restore customization and the selected active, unambiguous SKU. Cart identity is `productId::variantSku`; adding the same variant increases quantity and replaces its customization snapshot.

**Selected-variant order submission remains blocked by the existing backend contract.** This is not a frontend field-renaming problem:

1. `../server/src/modules/product/schemas/product.schema.ts:49` declares variants with `@Schema({ _id: false })`.
2. `../server/src/modules/product/product.repository.ts:26` projects variant SKU, name, attributes, optional price/image, and active status. Public variants have no MongoDB ID.
3. `../server/src/modules/orders/dto/create-order.dto.ts:83` accepts a MongoDB `productId` and optional MongoDB `variantId`. It does **not** accept `variantSku`.
4. `../server/src/modules/orders/services/order.service.ts:189` selects a variant only by `variantId`. Omitting it orders the base product; supplying a SKU cannot select the variant.
5. The configured deployed backend's `GET /docs-json` confirms the same Orders DTO and customization fields.

Consequently, checkout stops before uploads or `POST /orders` when an item selects a variant. It keeps the bag and shows an actionable error. Submitting an invented `variantSku`, constructing an ObjectId from a SKU, or silently omitting the variant would not fix this contract. Completing variant orders requires an authoritative existing Orders contract that can identify the publicly exposed variants. No such contract was found.

Products without variants use the existing Orders endpoint, resolving the public product ID to the product's real `_id` before submission. Their complete checkout flow was tested with intercepted order/upload responses; no real order was created.

## Verified contract

| Boundary                  | Actual implementation                                                                                         | Frontend handling                                                      |
| ------------------------- | ------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Product identifiers       | `_id` is MongoDB ObjectId; `productId` is the separate public ID                                              | Public ID identifies drafts/cart; catalog `_id` is submitted to Orders |
| Product price             | `pricing: number`, in rupees                                                                                  | Used only when variant price is omitted or there is no variant         |
| Variant                   | `sku`, `name`, `attributes`, optional `price`, optional `imageUrl`, `isActive`                                | Select only active variants with unique, nonblank SKUs                 |
| Customization permissions | `text`, `images`, `spotifyLink` booleans                                                                      | Render/save only server-enabled inputs into new cart snapshots         |
| Customization content     | `text?: string`, `images?: string[]`, `spotifyLink?: string`                                                  | Preserve existing multiple-image support and canonical backend names   |
| Order item request        | MongoDB `productId`, optional MongoDB `variantId`, quantity, customization                                    | Submit only verifiable requests; selected variants are blocked         |
| Quantity                  | Integer, 1–100                                                                                                | Snapshot, migration and quantity controls respect 100                  |
| Orders pricing            | Integer minor units; currency, subtotal, discount, shippingFee, grandTotal                                    | Success converts server total from paise to rupees                     |
| Orders response items     | productId, optional variantId, name, slug, imageUrl, quantity, unitPrice, subtotal, attributes, customization | Types match the server mapper; no invented item SKU/tax/customer ID    |

The requested `message`/single `image` storage examples conflict with the canonical API's `text`/`images[]` and the existing multiple-image UI. This implementation retains the actual canonical names and feature. Old `message`, `image`, and `uploadedImage` are recognized **only when reading old storage**; they are never emitted in new snapshots or order requests.

Variant price is optional in the real schema, and the server itself uses `variant.price ?? product.pricing`. An omitted price therefore inherits base pricing. A defined variant price, including **zero**, always wins. It is captured as a required resolved price in the cart's selected-variant snapshot.

## Audit scope and API flow

All requested source directories were indexed and searched: `src/app`, `src/components`, `src/features`, `src/services`, `src/store`, `src/hooks`, `src/lib`, and `src/types`. Workflow references were followed through pages, shared cards, variant selection, customization inputs, Redux reducers/selectors, storage, Firebase uploads, Axios, Orders request DTOs, and response rendering.

| API                          | Service                              | Consumers relevant to this workflow                                        |
| ---------------------------- | ------------------------------------ | -------------------------------------------------------------------------- |
| `GET /products`              | `productService.getProducts`         | Product listing, search page/header search, React Query list hook          |
| `GET /products/:slug`        | `productService.getProductBySlug`    | Product detail loader/hook; checkout catalog revalidation                  |
| `GET /products/featured`     | `productService.getFeaturedProducts` | Featured shelf hook and application prefetch                               |
| `GET /products/new-arrivals` | `productService.getNewArrivals`      | New-arrival shelf hook and application prefetch                            |
| `GET /products/related/:id`  | `productService.getRelatedProducts`  | RelatedProducts and related-products hook                                  |
| `POST /orders`               | `orderService.createOrder`           | CheckoutModal after validation, catalog checks, uploads and storage checks |

The existing Axios client, Firebase authorization interceptor, React Query hooks, App Router pages and Redux provider remain in use. Product-list response parsing and the previously fixed category flows are retained.

## Bugs found and fixes

Locations below refer to the resulting source, not the removed lines.

| File / location                                                                                                                                           | Root cause                                                                                                                          | Fix                                                                                                                                    |
| --------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `src/components/product/ProductGallery/ProductHero.tsx:21`                                                                                                | Selected variant, gallery image and saved SKU could diverge because they were maintained separately                                 | Keep one parent-owned draft; derive the selected catalog variant from its SKU                                                          |
| `src/components/product/Customization/CustomizationInputs.tsx:44`                                                                                         | Async image reads applied a whole draft captured before later text/SKU changes                                                      | Apply functional state updates to the latest parent draft                                                                              |
| `src/components/product/Customization/CustomizationInputs.tsx:91`                                                                                         | Both child inputs and ProductHero wrote customization storage                                                                       | ProductHero is the sole draft writer; inputs only update parent state                                                                  |
| `src/components/product/ProductGallery/ProductHero.tsx:50`                                                                                                | Restoring on a new Product object reference could overwrite edits for the same product                                              | Restore once per product ID; detail page keys the hero by product ID                                                                   |
| `src/components/product/ProductGallery/ProductHero.tsx:66`                                                                                                | Clearing a mounted PDP draft triggered autosave, recreating the deleted key                                                         | Handle the clear event and suppress autosave until another user edit                                                                   |
| `src/components/product/ProductGallery/ProductHero.tsx:28`                                                                                                | Image-read readiness was child-owned while Add to Bag needed it                                                                     | ProductHero owns preparation state and passes it to both inputs and purchase controls                                                  |
| `src/components/product/Customization/CustomizationInputs.tsx:50`                                                                                         | Oversized images were read into browser storage before the upload limit was checked                                                 | Reject files over the existing 20 MB upload limit before FileReader                                                                    |
| `src/components/product/ProductGallery/ProductGallery.tsx:45`                                                                                             | Gallery remounting/index-based selection showed the wrong image when the variant image already existed later in the gallery         | Keep a stable gallery; select by URL, reuse existing entries, prepend only a new variant image                                         |
| `src/components/product/ProductGallery/ProductGallery.tsx:50`                                                                                             | A no-image variant could retain the prior option's image; returning to a previously viewed SKU could restore its old thumbnail      | Reset selection before committing a changed variant context, including round trips                                                     |
| `src/types/product.ts:62`                                                                                                                                 | Duplicate image URLs/empty URLs made gallery entries and primary-image selection inconsistent                                       | Shared sorting excludes empty URLs and deduplicates by URL                                                                             |
| `src/components/product/VariantSelector/VariantSelector.tsx:19`                                                                                           | Inactive variants contributed option groups/values; missing combinations were not disabled consistently                             | Build groups from active variants and resolve exact combinations before constrained fallback                                           |
| `src/components/product/VariantSelector/VariantSelector.tsx:41`                                                                                           | A later-attribute change could silently alter earlier selections                                                                    | Earlier groups constrain later groups; changing an earlier group chooses a valid fallback for later groups                             |
| `src/components/product/VariantSelector/VariantSelector.tsx:98`                                                                                           | Active variants with no attributes, or identical attributes but distinct SKUs, had no distinct selectable option                    | Render named option buttons when attributes cannot distinguish available SKUs                                                          |
| `src/lib/product.ts:25`                                                                                                                                   | Live data contains duplicate active SKU `SDF` for diary letters N and P; SKU-based restore could select the wrong letter            | Exclude ambiguous SKUs from selectable/default variants and disable their attribute choices; upstream duplicate data remains unchanged |
| `src/features/cart/store/cart-item.ts:33`                                                                                                                 | A caller-provided variant object could supply stale/foreign price, image or attributes                                              | Resolve the supplied SKU against the current product's selectable variants before snapshotting                                         |
| `src/features/cart/store/cart-item.ts:82`                                                                                                                 | Empty variant image strings prevented the intended product-image fallback; selected snapshots could omit resolved price             | Use selected image → sorted primary image → placeholder; snapshot the resolved variant price                                           |
| `src/types/product.ts:7`, `src/types/cart.ts:8`                                                                                                           | Frontend assumed public variants had `_id` and stored an unverifiable cart `variantId`                                              | Remove nonexistent public variant/cart fields; preserve actual Orders DTO's separate `variantId` type                                  |
| `src/features/cart/store/cart-slice.ts:14`                                                                                                                | Random custom-item IDs overrode product/SKU identity, splitting the same variant into separate lines                                | Pure `productId::variantSku` identity; latest snapshots/customization win while quantity increases                                     |
| `src/features/cart/store/cart-slice.ts:5`                                                                                                                 | Quantity cap was 99 although Orders permits 100                                                                                     | Use the actual backend cap of 100                                                                                                      |
| `src/features/cart/store/cart-storage.ts:45`                                                                                                              | Old selected prices/images lost precedence to product snapshots; casts trusted malformed objects                                    | Parse unknown storage with guards, repair selected fields, sanitize attributes/images, preserve quantities and discard invalid entries |
| `src/features/cart/store/cart-storage.ts:159`                                                                                                             | Old random-ID copies and duplicate variant lines survived hydration                                                                 | Merge by canonical identity, sum quantities, retain the latest snapshot and write version 2                                            |
| `src/store/provider.tsx:25`                                                                                                                               | Migrated storage was not rewritten until a later cart edit                                                                          | Persist the migrated envelope immediately after hydration                                                                              |
| `src/store/provider.tsx:40`                                                                                                                               | Draft deletion could precede a failed cart persistence write; cart changes in another tab were ignored                              | Persist first, then clean removed-product drafts; hydrate on relevant storage events                                                   |
| `src/features/cart/components/CartLineItem.tsx:60`                                                                                                        | Cart displayed variant name or attributes instead of both and omitted SKU                                                           | Render name, attributes, SKU and canonical customization; use shared image/price accessors                                             |
| `src/features/cart/components/CartDrawer.tsx:45`                                                                                                          | Closed drawer controls remained focusable                                                                                           | Mark the closed drawer inert                                                                                                           |
| `src/lib/product.ts:13`, `src/features/cart/store/cart-selectors.ts:12`                                                                                   | Product/cards rounded away decimal amounts while checkout retained them; floating-point subtotal arithmetic could drift             | One INR formatter retaining up to two decimals; sum cart amounts as integer paise                                                      |
| `src/components/home/ProductShelf/ProductCard.tsx:23`                                                                                                     | Availability depended only on Product, even if every variant was inactive                                                           | Require an eligible active variant for a variant product; reuse shared default-variant price logic                                     |
| `src/components/home/ProductShelf/ProductCardCartButton.tsx:52`                                                                                           | Direct card additions could report success even when storage failed                                                                 | Persist the predicted Redux snapshot before dispatching success, using the existing reducer                                            |
| `src/features/checkout/components/CheckoutModal.tsx:580`                                                                                                  | Checkout summary omitted option image/name/attributes/SKU/customization                                                             | Render the same selected snapshot and customization as the bag, using shared price/image accessors                                     |
| `src/features/checkout/checkout-customization.ts:32`                                                                                                      | Checkout submitted public Product IDs although Orders validates MongoDB IDs; stale availability/prices/permissions were not checked | Read each unique product slug through the existing service, validate the catalog and send its actual `_id`                             |
| `src/features/checkout/checkout-customization.ts:65`                                                                                                      | Unsupported SKU submission or omission could reject the request or order the base product                                           | Block unverifiable selected-variant orders before uploads; do not invent a request field                                               |
| `src/features/products/product-customization.storage.ts:53`                                                                                               | Spotify URLs accepted outside `open.spotify.com` conflicted with the Orders validator                                               | Accept HTTPS song/playlist URLs on the actual supported host                                                                           |
| `src/features/checkout/components/CheckoutModal.tsx:63`                                                                                                   | Frontend phone validation accepted local strings the backend phone validator could reject                                           | Require a trimmed international-format number with country code                                                                        |
| `src/services/order/order-submission.storage.ts:7`                                                                                                        | Idempotency key existed only in the mounted modal; reload could create a second order for an unchanged retry                        | Save a SHA-256 body fingerprint plus UUID in localStorage and reuse it after reload; no address contents are stored in this record     |
| `src/features/checkout/components/CheckoutModal.tsx:282`                                                                                                  | Upload success did not establish that the resulting cart URLs had been persisted before order submission                            | Explicitly save current cart before POST; storage failure blocks submission with a visible error                                       |
| `src/features/cart/store/cart-slice.ts:97`                                                                                                                | Success cleared the entire current bag, including lines/quantity/customization added while the request was in flight                | Remove only submitted quantities whose customization still matches; preserve new or edited lines                                       |
| `src/features/checkout/components/CheckoutModal.tsx:297`                                                                                                  | Success left drafts for products outside the submitted/current cart and retained checkout draft state                               | Clear orphan product drafts according to the remaining cart, clear checkout Redux draft and retry record                               |
| `src/features/wishlist/ProductWishlistButton.tsx:29`                                                                                                      | Auth state changed before streamed Product UI hydrated, causing server/client disabled-attribute mismatches                         | Use a hydration-aware external-store snapshot for wishlist state/disabled rendering                                                    |
| `src/types/order.ts:26`                                                                                                                                   | Types allowed unsupported `customerId`, request `variantSku`, response item `sku`, and pricing `tax`; omitted real response fields  | Match the Orders DTO/mapper, including timeline, attributes, slug and customization                                                    |
| `src/components/product/ProductListing/SortSelect.tsx:20`, `src/lib/catalog-query.ts:48`, `src/app/products/page.tsx:58`, `src/services/api/errors.ts:40` | Assertions represented unvalidated values as canonical unions/error objects                                                         | Resolve allowed sort values and narrow existing API error types directly; no `any` added                                               |

Several pieces were already correct and were preserved: ProductInfo's basic variant-price priority, cart's basic selected-price priority, server-defined customization permission flags, the existing multi-image UI, React Query response flow, server total conversion from paise, Firebase authorization and guest-order token headers. Their presence was not treated as a bug.

## Contract mismatch audit

Removed mismatches: public `ProductVariant._id`, cart `variantId` derived from it, random cart identity field, unsupported Orders request `variantSku` and `customerId`, nonexistent response item `sku`, and nonexistent Orders `tax` field. Order response types now include the actual timeline and item attributes/customization/slug.

Repository-wide searches found **no runtime Product references** to `compareAtPrice`, `specifications`, `isPrimary`, `customizations`, `spotify_link`, `productPrice`, or `OriginalproductPrice`. Canonical cart snapshot `product.price` and `product.image` are still intentional fields; they are not Product API fields. Consumers use selected-variant values first.

Storage-only legacy aliases are intentionally retained for migration. Runtime components and order mapping use `text`, `images[]` and `spotifyLink` exclusively.

## Canonical state and data flow

```mermaid
flowchart TD
  API[GET /products/:slug] --> Hero[ProductHero owns draft and selected SKU]
  Storage[product-customization-productId] -->|restore active unique SKU and enabled input values| Hero
  Hero --> Selector[Controlled VariantSelector]
  Selector -->|real active catalog variant| Hero
  Hero --> Gallery[Variant image / stable gallery URLs]
  Hero --> Info[Resolved price / SKU / controlled inputs]
  Info -->|functional customization updates| Hero
  Hero -->|autosave after restoration| Storage
  Info --> Snapshot[createCartItem resolves SKU and clones snapshot]
  Snapshot --> Redux[Redux Toolkit productId::variantSku]
  Redux --> CartStorage[hhk-cart version 2]
  Redux --> Bag[Cart page / drawer]
  Redux --> Summary[Checkout selected snapshot / integer-paise subtotal]
  Summary --> Catalog[Revalidate through Product Service]
  Catalog -->|selected variant not identifiable by Orders DTO| Block[Visible error; preserve bag; no uploads / POST]
  Catalog -->|product without variants| Upload[Upload enabled images and persist completed URLs]
  Upload --> Retry[Persist body hash and idempotency UUID]
  Retry --> Orders[POST /orders using catalog MongoDB ID]
  Orders --> Success[Remove submitted quantities; clear orphan drafts]
```

`CustomizationInputs` retains only transient reading/error/pending-file UI state. ProductHero owns the SKU, text, Spotify link, serialized images, restoration readiness and image preparation state. ProductGallery owns the user's thumbnail choice; it cannot alter the selected SKU or purchase snapshot. Gallery browsing does not replace a selected variant's cart image.

Attribute groups follow their catalog order. Changing a later group preserves earlier groups; an impossible later combination is disabled. Changing an earlier group may reset later groups to an actual active variant. A saved inactive/deleted/ambiguous SKU falls back to the first active unambiguous SKU, retaining the remaining draft fields.

## Price and image rules

| Screen                                                    | Price                                                                       | Image                                                                                |
| --------------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Product hero / mobile CTA                                 | Selected variant price, otherwise explicitly inherited Product pricing      | Variant image immediately; primary product image when absent; placeholder when empty |
| Featured / NewArrivals / Related / listing / search cards | First selectable active variant price, otherwise Product pricing            | Sorted primary Product image; existing secondary hover image remains                 |
| Cart page / drawer                                        | Required resolved selected snapshot price, otherwise product snapshot price | Selected snapshot image → product snapshot image → placeholder                       |
| Checkout summary and estimate                             | Same snapshot accessor and subtotal selector as cart                        | Same image accessor as cart                                                          |
| Order success                                             | Backend `grandTotal / 100`                                                  | Existing success view does not show an order-image preview                           |

Cards intentionally retain **Product primary imagery** as requested for discovery cards; they do not represent a user-selected variant. Price `0` is valid, and `??` rather than truthiness controls price inheritance. New snapshots reject negative, nonfinite, unsafe or fractional-paise prices using the same precision constraint as Orders.

## Persistent formats and migration

Draft key: `product-customization-{publicProductId}`.

```json
{
  "selectedVariantSku": "SIZE-8X6",
  "text": "Happy Birthday",
  "spotifyLink": "https://open.spotify.com/track/123",
  "images": ["data:image/png;base64,..."]
}
```

Cart key: `hhk-cart`. New envelope:

```json
{
  "version": 2,
  "items": [
    {
      "productId": "PUBLIC12345",
      "variantSku": "SIZE-8X6",
      "quantity": 2,
      "product": {
        "name": "Personalized gift",
        "slug": "personalized-gift",
        "image": "https://example.com/8x6.jpg",
        "price": 123.45
      },
      "selectedVariant": {
        "sku": "SIZE-8X6",
        "name": "8x6",
        "attributes": { "Size": "8x6" },
        "price": 123.45,
        "imageUrl": "https://example.com/8x6.jpg"
      },
      "customization": {
        "text": "Happy Birthday",
        "spotifyLink": "https://open.spotify.com/track/123",
        "images": ["data:image/png;base64,..."]
      }
    }
  ]
}
```

The migrator accepts legacy bare arrays and version-1/unversioned envelopes. It handles malformed JSON, nulls, arrays masquerading as objects, invalid entries, nonfinite prices/quantities, invalid images and attribute values without crashing. It repairs SKU from the selected snapshot, prioritizes selected price/image, recognizes old full-Product pricing/images, removes random IDs and unverifiable variant IDs, bounds quantity, and merges duplicate product/SKU lines using the latest snapshot. The provider immediately writes the repaired version-2 envelope.

A historical SKU-only line is retained without inventing a missing variant name/attributes/price. Its old snapshot is not proof of current catalog correctness; checkout revalidates it and currently blocks selected variants under the verified Orders contract. Re-adding through the PDP produces a full current snapshot. Storage migration cannot reconstruct absent catalog data while offline.

Draft image migration preserves supported raster data URLs and HTTP(S) URLs, deduplicates them and removes expired blob/invalid URLs. Already uploaded Firebase/Google Storage URLs are reused during checkout. Other legacy remote image URLs are not silently converted into a valid upload; they produce a retry/re-add error if the existing uploader cannot use them.

`hhk-order-submission` contains only `{ fingerprint, key }`. An unchanged body reuses its idempotency UUID across reloads. A changed body gets a new UUID. Failed storage blocks POST. Successful order confirmation clears this record; cleanup failure does not misreport a confirmed order as failed.

## Exact submitted order item

For a product **without variants**, after catalog checks and image uploads:

```json
{
  "productId": "507f1f77bcf86cd799439011",
  "quantity": 2,
  "customization": {
    "text": "Happy Birthday",
    "images": [
      "https://firebasestorage.googleapis.com/v0/b/example/o/photo?alt=media"
    ],
    "spotifyLink": "https://open.spotify.com/track/123"
  }
}
```

Only enabled, nonempty customization is included. No client price, local image data, legacy field, public Product ID or unsupported SKU is submitted. Existing shipping/customer/billing/payment mapping remains, with international-format phone validation. Address form values remain in React Hook Form for a mounted modal; address persistence after a full reload was not implemented. Browser retry tests refill the same address after reload and verify the same complete order body/key.

The Orders success view remains a confirmation/total view. A separate order-history or item-preview screen is not implemented (`src/features/orders/index.ts` is a placeholder); no new screen was invented.

## Files changed in this audit

Earlier category/homepage fixes and unrelated existing working-tree edits are excluded from this migration list.

| File                                                           | Exact responsibility changed                                                                                              |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `src/types/product.ts`                                         | Remove nonexistent variant ID; shared image sort/filter/dedup                                                             |
| `src/types/cart.ts`                                            | Remove random cart ID, unverifiable variant ID and deprecated alias; require resolved variant name/price                  |
| `src/types/order.ts`                                           | Match actual Orders DTO and response mapper                                                                               |
| `src/lib/product.ts` (new)                                     | Shared valid-price, currency, active unique-SKU, price and image helpers                                                  |
| `src/lib/catalog-query.ts`                                     | Validate sort via canonical values without union cast                                                                     |
| `src/app/products/page.tsx`                                    | Validate sort without union cast; retain existing filters/pagination                                                      |
| `src/app/products/[slug]/page.tsx`                             | Product-ID hero key; sorted metadata primary image                                                                        |
| `src/components/product/ProductGallery/ProductHero.tsx`        | One controlled draft and derived variant, parent preparation state, once-per-product restore, clear-safe autosave         |
| `src/components/product/ProductGallery/ProductGallery.tsx`     | URL-stable gallery, reused/prepended variant image, synchronous variant-context reset                                     |
| `src/components/product/ProductInfo/ProductInfo.tsx`           | Controlled draft/preparation props, shared price, restore-ready purchase gating                                           |
| `src/components/product/Customization/CustomizationInputs.tsx` | Functional parent updates, single writer, file-size validation and unmount-safe async reads                               |
| `src/components/product/VariantSelector/VariantSelector.tsx`   | Active dynamic groups, disabled impossible choices, ordered fallback, named indistinguishable options                     |
| `src/components/product/ProductListing/SortSelect.tsx`         | Resolve actual option instead of casting event value                                                                      |
| `src/components/product/Price/Price.tsx`                       | Shared consistent INR formatting                                                                                          |
| `src/components/home/ProductShelf/ProductCard.tsx`             | Shared active-variant price, valid availability and primary image sorting                                                 |
| `src/components/home/ProductShelf/ProductCardCartButton.tsx`   | Safe persistent direct additions; unavailable variant links disabled                                                      |
| `src/components/layouts/Search/Search.tsx`                     | Same card price/image/currency; narrow click target safely                                                                |
| `src/features/cart/store/cart-item.ts`                         | Catalog-resolved variant snapshot and shared display accessors                                                            |
| `src/features/cart/store/cart-slice.ts`                        | SKU identity, cap 100, submitted-only success completion; remove deprecated aliases                                       |
| `src/features/cart/store/cart-selectors.ts`                    | Shared selected price and integer-paise subtotal                                                                          |
| `src/features/cart/store/cart-storage.ts`                      | Safe version-2 migration and persistence                                                                                  |
| `src/features/cart/components/CartLineItem.tsx`                | Consistent image/price, variant name plus attributes/SKU                                                                  |
| `src/features/cart/components/CartSummary.tsx`                 | Shared currency; remove nonexistent separate tax calculation wording                                                      |
| `src/features/cart/components/CartDrawer.tsx`                  | Closed drawer inert                                                                                                       |
| `src/features/products/product-customization.storage.ts`       | Safe storage migration, supported Spotify host, canonical writes, orphan cleanup                                          |
| `src/store/provider.tsx`                                       | Immediate migration write, persistence-before-cleanup, cross-tab cart hydration                                           |
| `src/features/checkout/checkout-customization.ts`              | Catalog validation, actual MongoDB-ID payload, selected-variant guard; retain partial-upload retry behavior               |
| `src/features/checkout/components/CheckoutModal.tsx`           | Full selected summary, actual phone/payload contract, persisted retry key/cart, submitted-only cleanup, clear Redux draft |
| `src/services/order/order-submission.storage.ts` (new)         | Persist minimal idempotency retry record across reloads                                                                   |
| `src/services/api/errors.ts`                                   | Use actual narrowed nested error fields without unsafe assertions                                                         |
| `src/features/wishlist/ProductWishlistButton.tsx`              | Prevent confirmed product-page hydration mismatch                                                                         |
| `tests/checkout-regression.cjs`                                | Update identity and catalog/request expectations; retain upload/interceptor regressions                                   |
| `tests/checkout-browser.mjs`                                   | Catalog interception, actual ID/phone assertions, retry reload and orphan cleanup checks                                  |
| `tests/product-workflow-regression.cjs` (new)                  | Snapshot, selectors, migration, variants, permissions, retries, completion and shared-card regressions                    |
| `tests/product-workflow-browser.mjs` (new)                     | Real ProductHero/gallery/cart/checkout interaction checks                                                                 |
| `tests/product-workflow-fixture-server.cjs` (new)              | Disposable read-only canonical catalog fixtures; rejects writes                                                           |
| `docs/frontend-product-workflow-audit.md` (new)                | This report, constraints and verification matrix                                                                          |
| `docs/modules/product-module.md`                               | Mark earlier reference as historical and point to this verified report                                                    |

`FeaturedProducts`, `NewArrivals`, `RelatedProducts` and `ProductGrid` already consume the shared ProductCard. Their pricing/image behavior changes through that shared component; no duplicated card implementation was added. The separate existing card cart button is retained rather than adding new UI to cards that do not currently render it.

## Verification results

| Check                                                                             | Result                                                                                                                                                                                            |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run typecheck`                                                               | Passed                                                                                                                                                                                            |
| Scoped ESLint on affected workflow source and test files                          | Passed                                                                                                                                                                                            |
| `node --test tests/product-workflow-regression.cjs tests/category-regression.cjs` | 26 passed: 19 workflow tests including existing checkout tests, 7 category regression tests                                                                                                       |
| `npm run build`                                                                   | Passed; initial sandbox attempt could not fetch existing FAQ Google Fonts, network-enabled retry succeeded                                                                                        |
| Product workflow browser suite                                                    | Passed against real Next.js pages/components with canonical local catalog fixtures, at desktop and mobile widths; no uncaught/hydration errors                                                    |
| Checkout browser suite                                                            | Passed with catalog/order/Firebase interception: validation, upload failure/retry, persisted URLs, guest token headers, duplicate-submit guard, reload retry, exact body/key, success and cleanup |
| Full repository ESLint                                                            | Existing 10 `react/no-unescaped-entities` errors in Careers (6) and FAQ (4), plus an unused Careers Link warning; outside this workflow and left unchanged                                        |
| Deployed API contract read                                                        | `/docs-json` confirmed MongoDB-ID Orders contract; live products confirmed public variants have no ID and duplicate diary SKU data                                                                |

Browser tests ran on an isolated copy of the frontend so the existing developer server and its environment were preserved. Catalog fixtures were supplied by a disposable read-only server. Order and upload writes were intercepted in a disposable Chrome tab. They demonstrate frontend behavior and request shape, **not** a successful live purchase, Firebase bucket permission verification or backend transaction correctness.

The existing Redux, React Query, category routing, product services, Firebase upload helper and authorization flow were preserved. Category regressions pass. This does not claim unrelated screens have undergone a full manual QA cycle.

## Manual test matrix and actual execution

| Scenario                                                | Expected behavior                                                                                  | Verification                                                                        |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Product without variants → Add → Checkout               | Primary image/base price, no SKU, catalog MongoDB ID and enabled customization in POST             | PDP Add browser + payload regression + intercepted checkout browser passed          |
| One active variant → select/reload/Add                  | Same SKU, image and price restored and snapshotted                                                 | Browser passed                                                                      |
| One active variant → submit order                       | Must identify this variant in Orders                                                               | **Blocked by verified backend contract**; no lossy base-product order               |
| Multiple variants → switch first/second attributes      | Exact combination or valid constrained fallback, UI price/image/SKU change together                | Two-attribute browser and regression passed                                         |
| Impossible combination                                  | Disabled; inactive values excluded                                                                 | Browser and regression passed                                                       |
| Different variants in bag                               | Separate lines                                                                                     | Browser and regression passed                                                       |
| Same variant with changed customization                 | Increment quantity and replace latest customization                                                | Browser/regression passed; customization is intentionally not an identity dimension |
| Selected variant price zero                             | Zero remains zero in hero, snapshot, cart and total                                                | Browser and regression passed                                                       |
| Missing optional price/image                            | Explicit inherited price captured; primary image used                                              | Regression and no-image variant browser passed                                      |
| Variant image already in gallery                        | Reuse correct entry immediately; no duplicate                                                      | Browser passed                                                                      |
| New variant image / no-image variant                    | Prepend one temporary entry / reset to primary                                                     | Browser passed                                                                      |
| Thumbnail → edit text                                   | Thumbnail remains selected                                                                         | Browser passed                                                                      |
| Thumbnail → different variant → return                  | Returned variant image replaces its old thumbnail                                                  | Browser passed                                                                      |
| Saved removed/inactive/ambiguous SKU                    | First active unique SKU; retain customization                                                      | Removed-SKU browser plus active/duplicate regression passed                         |
| Text only, image only, Spotify only, all together, none | Only enabled inputs render and enabled nonempty canonical fields are sent                          | All eight permission combinations regression; all-together browser passed           |
| Image reading while text changes                        | Latest text/SKU survive async completion                                                           | Browser passed                                                                      |
| Increment/decrement/remove/clear                        | Quantities and image/customization retained; last removal cleans draft                             | Browser controls/removal plus reducer regression clear passed                       |
| Reload product/cart                                     | Restore variant and text/Spotify/image content                                                     | Browser passed                                                                      |
| Legacy/malformed cart hydration                         | Repair valid snapshots, preserve quantity/customization, discard invalid entries without exception | Regression passed                                                                   |
| Upload failure/partial failure/retry                    | No order on failure; retain successful URLs, retry only remaining data images                      | Browser and partial-upload regression passed                                        |
| Order failure → reload → refill same address → retry    | Same body and idempotency key; no reupload                                                         | Browser passed                                                                      |
| Success during cart changes                             | Remove submitted quantity only; preserve new/edited lines and their drafts                         | Reducer/cleanup regression passed; ordinary success/orphan cleanup browser passed   |
| Mounted PDP draft cleanup                               | Empty UI, removed key stays absent until edit                                                      | Browser passed                                                                      |
| Checkout variant summary                                | Correct image, price, SKU, attributes and customization                                            | Browser passed; submit blocked safely                                               |
| Mobile cart/product layout                              | No horizontal overflow; existing controls remain responsive                                        | Browser passed at 390px, desktop at 1280px                                          |

## Maintenance and reproduction

Run the regression command above without downloading a test library. The suites execute actual TypeScript modules using the installed compiler and React renderer, stubbing only network/browser boundaries where needed.

For browser reproduction, start `node tests/product-workflow-fixture-server.cjs` on port 18080, run an **isolated frontend copy** with process-only `NEXT_PUBLIC_API_URL=http://127.0.0.1:18080` and `next dev --webpack --port 3102`, and start disposable headless Chrome with remote debugging port 9224 and a temporary user-data directory. Set `CHECKOUT_TEST_ORIGIN=http://localhost:3102`, then run the two browser scripts **sequentially** because they deliberately seed/reset the same origin's localStorage. Do not run them in a normal user's browser profile.

When an updated real Orders contract becomes available, change the typed request mapping and catalog verification together; retain the selected snapshot and regression assertions. Remove the variant guard only once the submitted identifier is demonstrably resolved by the backend to the selected variant. Do not introduce a fictitious variant ObjectId or infer an option from its display name.

Adding a canonical field requires updating its actual Product type, parent-controlled input if applicable, cloned cart snapshot, storage migration validation, UI consumers and actual Orders mapping as appropriate. Keep legacy aliases restricted to storage migration. Adding a new customization image must not overwrite the latest draft object captured by other interactions.

Production readiness is limited by the selected-variant Orders contract and upstream duplicate SKUs described above. The frontend fixes do not resolve those backend/data conditions.

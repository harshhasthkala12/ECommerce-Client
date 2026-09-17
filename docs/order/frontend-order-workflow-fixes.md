# Frontend Order workflow — implemented fixes and verification

Date: 2026-09-17. Frontend: Next.js 16.2.12. Scope: Product → Cart → Checkout → Order creation → Success. The visual layout, modal architecture, shared Axios client, Firebase authentication, order access-token header/storage, and persisted idempotency architecture are retained.

## 1. Audit report and evidence boundaries

The [pre-edit audit](./frontend-order-workflow-audit.md) was written before application edits. It inspected CheckoutModal, cart reducers/selectors/storage, ProductHero, ProductInfo, CustomizationInputs, VariantSelector, order service, shared Axios, Redux/provider, and storage helpers.

The sibling NestJS tree was inspected **read-only**. Its implementation changed independently while this task was running. The initial audit accurately records the earlier source, but its productId/plural-images contract and missing-variant-ID blocker are no longer the final contract. This task did not modify backend or admin files.

Final source checked:

| Backend source                                              | Verified behavior                                                                                    |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `../server/src/modules/product/schemas/product.schema.ts`   | Persistent variant subdocument IDs, explicit variant prices, availability                            |
| `../server/src/modules/product/product.repository.ts`       | Public variant ID/availability projection                                                            |
| `../server/src/modules/product/dto/product-response.dto.ts` | Public variant response ID                                                                           |
| `../server/src/modules/orders/dto/create-order.dto.ts`      | Required variantId/quantity; optional singular customization.image                                   |
| `../server/src/modules/orders/constants/order.constants.ts` | 100 lines, quantity 1–100, UUID/token architecture, HTTPS image/Spotify validation                   |
| `../server/src/modules/orders/services/order.service.ts`    | Resolves product/variant by ID, validates availability, stores authoritative snapshots/customization |
| `../server/src/modules/orders/mappers/order.mapper.ts`      | New variantSnapshot response; historical flat-item response branch retained                          |
| `../server/src/modules/orders/utils/order-pricing.util.ts`  | Variant rupees → integer paise once; subtotal + shipping − discount                                  |

This verifies source contracts, not deployed endpoints or database migration. No production order was created, no live MongoDB was inspected, no migration was run, and no real Firebase upload was made.

### Findings and resolutions

| Audit finding                                                                   | Resolution                                                                                             |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Product/SKU identity merged customized recipients and overwrote personalization | Product ID + variant ID + customization hash, with exact-signature merge check and collision-safe IDs  |
| Hydration repeated the same merge and discarded variant IDs                     | Version 3 storage retains IDs and independent personalization, reads older envelopes                   |
| Product draft/selector matched SKU                                              | Persistent variant ID selection/persistence; SKU is display or one-time migration fallback only        |
| Checkout unconditionally blocked real variants                                  | Fresh catalog ID validation with explicit price/availability checks                                    |
| New backend rejects productId/snapshot fields and plural images                 | Exactly variantId, quantity, optional text/image/spotifyLink                                           |
| Multiple image selection incompatible with singular image contract              | One image per new selection/line; preserved legacy multi-image lines are explicitly blocked for review |
| Upload failure could stop later independent lines being processed               | allSettled across lines, per-line successful URL callbacks, stable line-owned paths                    |
| Recomputed hash after URL replacement could change the line identity            | Persist original line ID across upload and reload                                                      |
| Success omitted subtotal/shipping/discount and treated non-COD as partial COD   | Separate CheckoutSuccess, server-only pricing rows, explicit COD/partial COD/UPI labels                |
| Currency conversion risk                                                        | Catalog/cart remain rupees; backend order amounts divided by 100 once for display                      |
| Draft keys used public IDs while new cart uses canonical IDs                    | New drafts use canonical product ID; read-only public-ID restore fallback; reset clears both keys      |
| Optional email validation could reject whitespace-only input                    | Trim before blank/email union validation                                                               |
| Reusable stored keys accepted more than backend UUIDv4 contract                 | Strict UUIDv4 reuse validation; generation and payload fingerprint unchanged                           |

## 2. Current architecture and request lifecycle

```mermaid
flowchart TD
  Product["ProductHero / ProductInfo: selected variant _id"] --> Cart["createCartItem: variantId + owned customization"]
  Cart --> Redux["Redux cart: stable customized line IDs"]
  Redux <--> Storage["hhk-cart v3 localStorage"]
  Redux --> Modal["CheckoutModal: RHF/Zod + synchronous submit lock"]
  Modal --> Fresh["Fresh GET /products/{slug}"]
  Fresh --> Upload["One image per line; local data URL → uploaded HTTPS URL"]
  Upload --> Persist["Save completed URL to its own cart line"]
  Persist --> Payload["variantId + quantity + optional text/image/spotifyLink"]
  Payload --> Key["SHA-256 payload fingerprint + persisted UUIDv4"]
  Key --> Axios["Existing orderService / shared Axios"]
  Axios --> Backend["NestJS: authoritative variant snapshot and pricing"]
  Backend --> Result["Save access token; reconcile purchased lines; CheckoutSuccess"]
```

1. ProductHero selects a fresh, active, available variant with a valid persistent ID and explicit rupee price.
2. ProductInfo creates a cloned cart snapshot and pre-persists the next Redux state before dispatching.
3. A line owns its text, local image, and Spotify link. Adding a different customization never changes an existing line.
4. Checkout snapshots the submitted lines. Zod validates shipping, optional email, separate billing when enabled, and payment selection.
5. A ref prevents multiple concurrent submissions; inputs/close controls are disabled while processing.
6. prepareOrderItems fetches each unique product slug once for this attempt and validates **all lines before uploads**.
7. Images already represented by uploaded HTTPS URLs are reused. Local image uploads are scoped to the stable line ID.
8. Every completed upload updates its own Redux line immediately. The provider persists changes synchronously.
9. The final serialized request contains no client prices, product names, productId, SKU, attributes, or product/variant snapshots.
10. The existing request fingerprint/UUID helper obtains the retry identity. Checkout explicitly persists the cart before sending.
11. Existing Axios attaches Firebase bearer auth when available. orderService adds Idempotency-Key and the previous guest order token when present.
12. The service unwraps the existing response envelope. Checkout stores the returned token, removes only matching submitted quantities/customizations, clears orphaned drafts and the submission marker, and renders server confirmation.

```mermaid
sequenceDiagram
  participant PDP as Product page
  participant Bag as Redux / localStorage
  participant Form as CheckoutModal
  participant Prep as prepareOrderItems
  participant Catalog as Product API
  participant Firebase as Firebase Storage
  participant API as Order API
  participant Success as CheckoutSuccess
  PDP->>Bag: addItem(variantId, customization, stable line ID)
  Bag->>Form: owned lines + estimated rupee subtotal
  Form->>Form: validate fields + acquire inFlight lock
  Form->>Prep: immutable submission snapshot
  Prep->>Catalog: fresh GET once per unique slug
  Catalog-->>Prep: persistent IDs, prices, availability, capabilities
  Prep->>Prep: validate all lines
  opt local image exists
    Prep->>Firebase: upload at line-owned path
    Firebase-->>Prep: uploaded HTTPS URL
    Prep->>Bag: replace only matching line/source; retain ID
  end
  Prep-->>Form: variantId/quantity/customization.image items
  Form->>Bag: save UUID/body fingerprint and completed URLs
  Form->>API: POST /orders with existing headers
  API-->>Form: order + accessToken
  Form->>Bag: store token; reconcile submitted quantities; clear retry marker
  Form->>Success: authoritative order.pricing and order.payment
```

Order history, order details, tracking/timeline pages, frontend order CRUD, and profile autofill are not added by this change. Existing auth/guest presentation and the COD/partial-COD form remain unchanged; UPI is labelled correctly if returned but is not newly enabled as a checkout option.

## 3. Cart line identity

`src/features/cart/store/cart-identity.ts` centralizes identity:

```ts
return JSON.stringify([
  custom?.text?.trim() ? custom.text : "",
  custom?.images ?? [],
  custom?.spotifyLink ?? "",
]);
```

The hash uses two 32-bit multiplication streams, producing 16 hexadecimal characters. This is an internal identity hash, **not** a cryptographic signature or security boundary. Reducer/storage merges also compare the exact customization signature, so a hash collision cannot replace another recipient. Collision cases receive a distinct numeric suffix.

Modern identity:

```text
canonicalProductId::variantId::customizationHash
```

Legacy identity before resolution:

```text
savedProductId::legacy:variantSku::customizationHash
```

Same variant, same customization merges quantity (maximum 100). Same variant with John versus Rahul becomes two separate lines. Different persistent IDs remain separate even if display SKUs are identical.

The persisted `id` is deliberately stable when a data URL becomes an uploaded URL. Rehashing at that point would break callbacks, quantity controls, upload ownership, and checkout reconciliation. The storage parser validates the namespace/hash shape before trusting saved IDs.

The quantity selector now takes variantId rather than SKU. It sums matching variant quantities across independently customized lines. Exact line operations continue to use getCartItemKey.

## 4. Current payload and response

All values below are synthetic examples of the inspected shape.

```http
POST /orders
Content-Type: application/json
Idempotency-Key: 550e8400-e29b-41d4-a716-446655440000
X-Order-Access-Token: <existing token, only when present>
Authorization: Bearer <Firebase ID token, only when available>
```

```json
{
  "customer": {
    "name": "Test Buyer",
    "phone": "+919876543210"
  },
  "shipping": {
    "fullName": "Test Buyer",
    "phone": "+919876543210",
    "addressLine1": "Test address",
    "city": "Delhi",
    "state": "Delhi",
    "postalCode": "110001",
    "country": "IN"
  },
  "items": [
    {
      "variantId": "507f1f77bcf86cd799439012",
      "quantity": 2,
      "customization": {
        "text": "Happy Birthday",
        "image": "https://firebasestorage.googleapis.com/v0/b/example/o/custom.png?alt=media",
        "spotifyLink": "https://open.spotify.com/track/123"
      }
    }
  ],
  "paymentMethod": "cod"
}
```

Separate billing is included only when selected. Nonblank optional address/email fields are included after cleaning. Empty customization fields are omitted; uncustomized items do not need a customization object.

New response items:

```ts
{
  variantSnapshot: {
    variantId: string;
    name: string;
    price: number; // integer paise
    attributes: Record<string, string>;
    imageUrl?: string; // catalog variant image, not customer upload
  };
  quantity: number;
  subtotal: number; // integer paise
  customization?: { text?: string; image?: string; spotifyLink?: string };
}
```

The frontend does not submit variant images as customization. The backend resolves the selected variant and owns variantSnapshot.imageUrl. The actual backend mapper was exercised read-only in the regression suite to verify it retains the supplied authoritative image.

### Breaking compatibility changes

| Earlier contract/state                  | New contract/state              | Action                                                           |
| --------------------------------------- | ------------------------------- | ---------------------------------------------------------------- |
| productId with optional variantId       | required variantId only         | Deploy compatible backend/catalog before this client             |
| customization.images array in Order API | customization.image string      | One uploaded URL per OrderItem                                   |
| Flat new-order item snapshot            | variantSnapshot object          | Update downstream consumers of new create responses              |
| Variant price inherited from product    | Explicit variant price required | Migrate catalog prices; do not silently select base product      |
| SKU-based product draft selection       | selectedVariantId               | Legacy unique-SKU restore supported                              |
| SKU-based quantity selector argument    | variantId                       | Update external selector callers if any                          |
| Cart storage version 2                  | Version 3                       | Automatic read migration; avoid rolling back to a v2-only client |

The Order POST endpoint, root customer/shipping/billing/payment shape, response envelope, accessToken field, and header names are not changed by this frontend task. Backend changes were independently made, not implemented here.

## 5. Fresh variant and customization validation

prepareOrderItems verifies:

- One to 100 cart lines, integer quantity 1–100.
- Fresh product identity matches the saved public or canonical ID; canonical product ID is a MongoDB ObjectId-shaped value.
- Product is available.
- Existing variantId resolves to exactly one variant on that product. A missing/invalid current option cannot silently fall back to the first variant.
- Only old records without variantId may resolve a **unique exact SKU** against the fresh product.
- Variant ID is valid; variant is active and not explicitly unavailable.
- Variant has an explicit finite nonnegative price equal to the displayed saved cart estimate.
- Only meaningful optional customization values require the corresponding fresh product capability. Empty objects/arrays/fields do not cause a false block.
- More than one legacy image produces an actionable review error before any uploads. Original cart images remain intact.
- Spotify links use the backend's track/playlist pattern, including supported query/fragment form. Invalid Spotify host/path/whitespace is rejected.

A changed price prompts remove/re-add rather than silently submitting a new estimate. Backend pricing still remains authoritative if the catalog changes again between verification and creation.

Legacy resolution updates the line's variantId and snapshot via resolveCartVariant. The submission snapshot is updated too, so upload callbacks and completeCheckout use the same resolved identity. Collision-safe migration prevents a legacy line from sharing an upload key with a modern line already present.

## 6. Image ownership and retries

New selection accepts one JPEG/PNG/WebP/GIF file, maximum 20 MB. FileReader stores a persistent data URL, not an expired object URL. Selecting another image replaces this draft's prior image; text/Spotify edits made during the asynchronous read are preserved by functional state updates.

The preview/UI representation remains `images?: string[]` for compatibility with existing previews and safe old storage migration. New selection yields zero/one element. This internal array is translated to singular `customization.image` at the API boundary; it is never submitted as plural images.

Upload path:

```text
custom_images/{temporaryCheckoutUUID}/{encodeURIComponent(stableCartLineId)}.{extension}
```

Each independent line gets a distinct path, including same-variant/different-customization lines. Uploaded HTTPS URLs are reused, including non-Firebase URLs accepted by the URL check; the backend remains the final HTTPS validator.

allSettled runs independent line preparation and waits for successful siblings even if one upload fails. Every success invokes `onUploaded(key, source, url)`; replaceCustomizationImage matches the **line key and source**. A shared local source in two lines cannot cause a global image replacement.

On retry, completed lines use saved URLs and do not upload again. Failed lines keep their local source. The mounted modal retains its temporary upload session/path. After reload, completed URLs and stable IDs survive; unfinished uploads may use a new temporary session.

Limitations retained: a remote upload completed without a retrieved/saved download URL may leave an unreferenced object, especially across reload. This task does not add backend orphan cleanup or guarantee exactly-once storage operations. Firebase SDK retries/timeouts are bounded by the existing storage helper; guest upload authorization depends on actual bucket rules.

## 7. Pricing and success behavior

| Stage                  | Source                                  | Unit                                                      | Display                             |
| ---------------------- | --------------------------------------- | --------------------------------------------------------- | ----------------------------------- |
| Product                | Selected variant.price                  | Rupees                                                    | Existing product formatter          |
| Cart/checkout estimate | Saved per-line variant price × quantity | Rupees; subtotal sums in integer paise then converts once | Estimated subtotal, not final total |
| Created order          | Backend order.pricing                   | Integer paise                                             | Divide by 100 once                  |
| Success payment        | Backend order.payment                   | Enum/status                                               | Explicit COD/partial COD/UPI labels |

CheckoutSuccess retains the existing visual wrapper, icon, order-number row and Continue shopping button, adding rows for subtotal, shipping, discount and grand total. It never replaces returned pricing with the cart estimate.

Example verified against the actual backend pricing helper:

```text
Catalog variant price: ₹599
Backend subtotal:       59900 paise
Backend shipping:        5000 paise
Backend discount:       10000 paise
Backend grandTotal:     54900 paise
Success display: ₹599 + ₹50 − ₹100 = ₹549
```

The server pricing helper caps configured merchandise discount to subtotal. The frontend does not introduce coupon selection, shipping quotes, a pricing endpoint, or client-supplied discounts.

Continue shopping uses the existing /products link and close callback. Closing success unlocks scrolling; closing while an order is in flight remains blocked. The mobile success layout has no horizontal overflow in the browser test.

## 8. Storage and architecture preservation

| Key                                           | Current purpose / migration                                                                                   |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| hhk-cart                                      | Version 3 cart envelope; reads raw arrays and versions 1/2/3; retains customization and persistent/stable IDs |
| product-customization-{canonicalProductId}    | Product draft with selectedVariantId/text/images/spotifyLink                                                  |
| product-customization-{legacyPublicProductId} | Read-only restore fallback; reset clears old/new keys; new writes use canonical ID                            |
| hhk-order-submission                          | Existing payload fingerprint and UUIDv4; reuse only when final body matches                                   |
| hhk-order-access-token                        | Existing last raw guest order token, reused by orderService                                                   |

Do not manually clear the submission marker after a timeout merely to make a retry work. Identical final requests reuse their persisted UUID; changed bodies obtain a new UUID by the existing algorithm.

Do not drop X-Order-Access-Token on an identical retry. Backend retry scope/token generation and guest ownership are unchanged. No additional token scheme or order Redux slice was introduced.

The existing access-token setter still tolerates unavailable localStorage. In a browser that refuses storage, durable guest order access cannot be guaranteed. Checkout blocks before POST if cart/submission persistence fails, but this task does not redesign token storage or browser privacy restrictions.

## 9. Migration and deployment notes

1. Confirm the deployed backend exposes variant _id, explicit price, activity/availability, and accepts the variant-only/singular-image DTO. Source inspection is not deployment verification.
2. Run the separately maintained backend catalog migration/backfill in its own authorized workflow. Existing products without persistent variants/default options must be corrected before checkout; this task did not perform it.
3. Deploy backend/catalog compatibility before this frontend. A variant-only request is deliberately incompatible with the old DTO.
4. Cart hydration automatically upgrades valid older envelopes to v3 via the existing provider. No global bag/token reset is needed.
5. Old SKU-only lines migrate only when the saved SKU uniquely matches a fresh variant and price. Ambiguous/removed/changed options require re-add.
6. Existing multi-image lines remain visible and preserved, but require review/re-add with one image before submission.
7. Old personalization already overwritten by the former merge algorithm cannot be recovered from frontend storage. The fix prevents future loss; it cannot reconstruct missing recipients.
8. Product drafts first read canonical keys, then legacy public keys. New writes use canonical keys; reset handles both.
9. Preserve pending order fingerprints/tokens across deployment. Do not promise an old pending productId/plural-image request can replay under the new DTO; review uncertain prior submissions before intentionally placing a changed-body order.
10. Historical backend flat-item responses remain in its mapper. The updated frontend create-response type describes new creation, not a newly implemented historical order browser.

## 10. Verification checklist

### Automated regression suite

Command: `node --test tests/product-workflow-regression.cjs`.

Result: **30 passed, 0 failed**. The suite imports the checkout regression tests and runs actual TypeScript modules using the installed compiler. Product/API/upload requests are stubbed; the sibling backend mapper/pricing helper are executed read-only.

| Requested scenario            | Result                             | Evidence and boundary                                                                                                                                  |
| ----------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1 product + text              | PASS                               | Exactly one variant-only OrderItem with unchanged meaningful text                                                                                      |
| 3 products + 3 customizations | PASS                               | Three independently matched variant IDs/customization texts                                                                                            |
| Same variant + John/Rahul     | PASS                               | Two lines through reducer, v3 persistence/reload, and payload preparation                                                                              |
| Variant with image            | PASS at snapshot/response boundary | Correct client variant image; no spoofed image payload; actual backend mapper preserves variantSnapshot.imageUrl; database persistence not live-tested |
| No customization              | PASS                               | Empty optional draft fields allowed; no upload; omitted customization payload                                                                          |
| Shipping + discount           | PASS                               | Actual backend pricing helper verifies 59900 + 5000 − 10000 = 54900; rendered success shows ₹599/₹50/₹100/₹549                                         |

Additional checks: zero-price variants, invalid/missing/duplicate IDs, shared display SKUs, unsupported fresh capabilities, changed prices, unavailable products/variants, partial upload failure, owned URL replacement, uploaded URL reuse, reload identity, UUID reuse/change/storage failure, guest token headers, Firebase bearer headers, line-sensitive success reconciliation, legacy image aliases, unique SKU migration and migration collisions.

### Real browser checks

| Script                             | Result | Coverage                                                                                                                                                                                                                                                                                                                           |
| ---------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| tests/checkout-browser.mjs         | PASS   | Real cart/CheckoutModal; refresh/previews; invalid form/billing; intercepted upload denial; saved upload URL; intercepted POST failure; reload + identical UUID/payload retry; rapid-click lock; saved guest token; purchased-cart/draft cleanup; success server pricing; mobile overflow/scroll locking; Continue shopping unlock |
| tests/product-workflow-browser.mjs | PASS   | Real ProductHero/VariantSelector/gallery; attributes/impossible combinations; variant price/image/ID; file reading with concurrent text edit; draft save/restore/fallback; cart merging/separate variants; quantities; single/default/inactive variants; mobile layout; no uncaught/hydration errors                               |

The checkout browser intercepts **all order writes and Firebase Storage requests**. Product browser tests use a disposable read-only catalog server and never submit checkout. These are frontend integration tests, not live payments/customer/DB verification.

Development-session observations: the initial Product browser cold run timed out waiting for draft hydration; its warmed rerun passed. An earlier Checkout browser run used an outdated no-ID fixture and correctly rejected it; the fixture was corrected and the run passed. No application validation was relaxed to satisfy those old fixtures.

### Static checks

- TypeScript `tsc --noEmit`: PASS.
- ESLint on modified application code and workflow tests, with `--max-warnings 0`: PASS.
- Prettier check on all modified application code, tests, and order documents: PASS.
- `git diff --check`: PASS.
- Production build and live backend/Firebase-rule verification were not run as part of these results.

## 11. Modified-file reference

Paths are relative to the frontend root. Unrelated AuthForm edits, AGENTS/CLAUDE removals, and documentation-folder reorganization belong to the existing/concurrent worktree and were not introduced by this task.

| File                                                         | Change                                                                                                           |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| src/types/product.ts                                         | Persistent variant _id, required explicit price, availability                                                    |
| src/types/cart.ts                                            | Stable line ID, variantId and selected-variant ID; SKU migration/display annotation                              |
| src/types/order.ts                                           | Variant-only request, singular customization.image, new variantSnapshot response                                 |
| src/lib/product.ts                                           | Select valid available unique-ID variants with explicit valid prices; no selected-variant base-price inheritance |
| src/features/cart/store/cart-identity.ts                     | New central customization signature/hash/stable-key helper                                                       |
| src/features/cart/store/cart-item.ts                         | Canonical product/variant IDs, owned cloned customization/snapshot, meaningful exact text                        |
| src/features/cart/store/cart-selectors.ts                    | Variant-ID quantity selection                                                                                    |
| src/features/cart/store/cart-slice.ts                        | Personalization-aware merges, stable hydration, scoped legacy ID resolution                                      |
| src/features/cart/store/cart-storage.ts                      | v3 migration, safe independent lines and upload identity retention                                               |
| src/features/products/product-customization.storage.ts       | ID draft persistence, public-key restore fallback, legacy aliases, backend-aligned Spotify pattern               |
| src/components/product/ProductGallery/ProductHero.tsx        | ID selection/restore/persistence/gallery key; canonical draft keys                                               |
| src/components/product/ProductInfo/ProductInfo.tsx           | Valid available variant purchase guard, reset both draft keys                                                    |
| src/components/product/VariantSelector/VariantSelector.tsx   | ID-based option keys/pressed state                                                                               |
| src/components/product/Customization/CustomizationInputs.tsx | Single-image selection/replacement with preserved concurrent field edits                                         |
| src/components/home/ProductShelf/ProductCard.tsx             | Do not label no-orderable-variant products as available                                                          |
| src/features/checkout/checkout-customization.ts              | Fresh validation, legacy resolution, singular exact payload and independent upload recovery                      |
| src/features/checkout/components/CheckoutModal.tsx           | Trim optional email, stable submitted snapshots, resolved-ID callback, extracted success                         |
| src/features/checkout/components/CheckoutSuccess.tsx         | New same-layout server-only confirmation/pricing/payment component                                               |
| src/services/order/order-submission.storage.ts               | Strict UUIDv4 stored-key reuse validation                                                                        |
| tests/checkout-regression.cjs                                | Updated identity/payload/upload recovery expectations                                                            |
| tests/product-workflow-regression.cjs                        | Updated ID/price fixtures; six scenarios; mapper/pricing/legacy/ownership checks                                 |
| tests/checkout-browser.mjs                                   | Compatible ID/singular-image fixtures; server pricing/mobile/continue assertions; timeout diagnostics            |
| tests/product-workflow-fixture-server.cjs                    | Persistent unique product/variant fixture IDs, explicit default variants                                         |
| tests/product-workflow-browser.mjs                           | ID draft/cart assertions; no obsolete blocker submission; safe read-only flow                                    |
| docs/order/frontend-order-workflow-audit.md                  | Mark baseline as historical and link final results                                                               |
| docs/order/frontend-order-workflow-fixes.md                  | This audit addendum, contracts, migration, modified files and results                                            |
| docs/order/FRONTEND_ORDER_MODULE.md                          | Explicit pre-refactor snapshot notice pointing to current checkout reference                                     |

No new dependencies, endpoints, order slices, Firebase apps, auth flows, admin behavior, or tracking/history UI were introduced.

## 12. Debugging and release smoke checks

| Symptom                                 | Inspect                                                                      | Expected action                                                                                         |
| --------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Valid variant appears unavailable       | Fresh product variants _id/price/isActive/isAvailable; getSelectableVariants | Correct catalog/migration; never invent an ObjectId or substitute SKU                                   |
| Price-change review error               | Saved selectedVariant.price versus fresh variant.price                       | Re-add after review; do not recalculate success from cart                                               |
| Two recipients share a line             | createCartLineId, exact signature, v3 envelope                               | Verify current client/storage version and customization values; old lost recipients cannot be recovered |
| Image moves to another recipient        | Stable id + scoped replaceCustomizationImage callback                        | Trace the key/source; do not replace by product ID globally                                             |
| Upload retries endlessly                | Firebase storage helper, bucket config/rules, bounded timeout                | Resolve authorization/network/config; preserve cart/source and successful sibling URLs                  |
| API rejects productId/images            | OrderItemRequest/prepareOrderItems and deployed DTO                          | Deploy matching variant-only/singular-image contract; inspect body for unknown fields                   |
| Duplicate-looking attempt after timeout | hhk-order-submission + guest token header                                    | Preserve original retry identity; distinguish identical retry from changed-body new submission          |
| Success shows 59,900 instead of ₹599    | Backend units and CheckoutSuccess amount /100                                | Confirm integer paise server contract and only one conversion                                           |
| Legacy cart cannot resolve option       | Fresh exact SKU match count and price                                        | Review/re-add ambiguous/unavailable/changed options; no first-option fallback                           |
| Legacy multiple-image error             | Cart customization.images                                                    | Preserve then review/re-add one image per line                                                          |
| Mobile close/scroll issue               | CheckoutModal inFlight ref, body overflow cleanup, success close             | Wait for bounded submit/upload completion; verify dialog lifecycle                                      |

Release smoke tests still needed against the actual deployment: catalog backfill, guest image bucket permissions, authenticated customer linkage, backend token/idempotency replay across deployment, live order persistence including variant image/customization, shipping/discount configuration, and existing admin/historical-order views. The frontend automated passes do not replace those environment-specific checks.

# Order workflow audit — before implementation

> Historical pre-edit audit. The backend changed independently during inspection, and the initial contract blockers below were superseded. For the completed frontend changes, final inspected backend contract, migration notes, modified files, and verification results, see [frontend-order-workflow-fixes.md](./frontend-order-workflow-fixes.md). Preserve this report as the baseline, not as the current implementation contract.

Date: 2026-09-17. Scope: Next.js frontend, with read-only inspection of the sibling NestJS source in `../server`. No runtime application changes have been made for this request. The previously generated `FRONTEND_ORDER_MODULE.md` is preserved.

### Working-tree change detected after this audit was written

The sibling backend is being independently refactored while this task runs. A reinspection found `ProductVariantSchema` changed to `@Schema()` with persistent `_id`, required rupee price and isAvailable, and public projection/DTO now exposing `_id`/isAvailable. The initial missing-ID finding below records the pre-change baseline, not the latest schema. The backend's independently added `ORDER_CHECKOUT_AUDIT.md` also describes planned variant-only requests, singular customization.image, and variantSnapshot responses; those plans are not treated as a runtime contract until the corresponding source is implemented. Frontend work can proceed on cart identity and variant-ID state without editing backend files. Final payload/response handling and verification must recheck the actual updated DTO/service rather than the initial baseline.

## Executive findings

The requested frontend-only variant refactor is blocked by the current backend product contract. Product variants explicitly disable MongoDB subdocument IDs and public product queries omit IDs, while order creation requires a MongoDB `variantId` and resolves it against a variant `_id`. Inventing an ID, using an array index, hashing a SKU into an ObjectId, or silently ordering the base product would not fix this inconsistency.

Two examples in the requested change differ from the real backend contract:

- Customization uses `images?: string[]`, **not** singular `image`. The global validation pipe rejects unknown fields. Retaining `images` preserves the current multiple-image UI without redesign or a breaking Order API change.
- Every item requires canonical `productId`; `variantId` is optional in the DTO but needed to select a variant. A request containing only `variantId` is not valid.

Catalog prices are rupees; stored/returned order amounts are integer paise. The existing success `grandTotal / 100` conversion is correct for this backend. Missing subtotal/shipping/discount rows are a real UI gap; removing the conversion is not the fix.

Cart customization overwrite is real: identity ignores personalization. Storage hydration also merges those lines, and migration currently drops `variantId`. Both reducer and persistence need coordinated changes.

## 1. Inspected implementation

| Area               | Relevant frontend files                                                                                                                            | Findings                                                                                                                         |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Checkout           | `src/features/checkout/components/CheckoutModal.tsx`, `CheckoutField.tsx`                                                                          | Global dialog, RHF/Zod shipping/billing/payment, ref lock, explicit pre-POST persistence, immediate result UI                    |
| Cart               | `src/features/cart/store/cart-slice.ts`, `cart-item.ts`, `cart-selectors.ts`, `cart-storage.ts`; cart components                                   | Product/SKU identity, overwrite on addition, v2 persistence, snapshot-sensitive purchase reconciliation                          |
| Product page       | `src/components/product/ProductGallery/ProductHero.tsx`, `ProductInfo/ProductInfo.tsx`; `src/app/products/[slug]/page.tsx`                         | Browser customization restore, SKU selection, validated/pre-persisted add to bag                                                 |
| Customization      | `src/components/product/Customization/CustomizationInputs.tsx`, `CustomizationImage.tsx`; `src/features/products/product-customization.storage.ts` | Text/Spotify/multiple images, local FileReader data URLs, individually owned object URL previews                                 |
| Variants           | `src/components/product/VariantSelector/VariantSelector.tsx`, `src/types/product.ts`, `src/lib/product.ts`                                         | Active unique-SKU matching; no variant ID in ProductVariant                                                                      |
| Preparation/upload | `src/features/checkout/checkout-customization.ts`, `src/lib/firebase/storage.ts`                                                                   | Fresh catalog validation; unconditional valid-variant blocker; allSettled image recovery; Firebase URL reuse                     |
| Order service      | `src/services/order/order.service.ts`                                                                                                              | POST /orders; no SKU in current request; create result unwrapping                                                                |
| Axios              | `src/services/api/api.ts`, `errors.ts`, `endpoints.ts`; `src/config/env.ts`                                                                        | Shared credentials/JSON/timeout/base URL, optional Firebase bearer, normalized errors                                            |
| Redux/provider     | `src/store/store.ts`, `provider.tsx`; checkout/UI/auth slices                                                                                      | Durable cart and active modal; checkout draft unused as form backing; result is local state                                      |
| Order storage      | `src/services/order/order-submission.storage.ts`, `order-access-token.storage.ts`                                                                  | Persisted body fingerprint/UUID and last guest token; preserve architecture                                                      |
| Tests              | `tests/checkout-regression.cjs`, `tests/product-workflow-regression.cjs`, `tests/checkout-browser.mjs`                                             | Existing tests verify current behavior, including merge and variant blocking; these expectations must change with implementation |

Bundled Next.js 16.2.12 server/client component guidance was read from `node_modules/next/dist/docs/01-app/01-getting-started/05-server-and-client-components.md`. Existing dialog/component boundaries and styling should remain intact.

## 2. Verified backend contracts

### 2.1 Variant contract contradiction — implementation blocker

`../server/src/modules/product/schemas/product.schema.ts`:

```ts
@Schema({ _id: false })
export class ProductVariantSchema implements ProductVariant {
```

`../server/src/modules/product/product.repository.ts` exposes `variants.sku`, name, attributes, price, imageUrl, and isActive in `PUBLIC_PRODUCT_FIELDS`, but not `variants._id` or a variantId.

`../server/src/modules/product/dto/product-response.dto.ts` similarly has no ID in `ProductVariantResponseDto`.

Meanwhile, `../server/src/modules/orders/dto/create-order.dto.ts` declares:

```ts
@ApiProperty() @IsMongoId() productId!: string;
@ApiPropertyOptional() @IsOptional() @IsMongoId() variantId?: string;
```

The Order service's `snapshot()` selects by `candidate._id?.toString() === input.variantId` and rejects missing/inactive matches. Therefore enabling a frontend variant request requires stable persisted variant IDs, their public exposure, and migration of existing variants. Source inspection does not establish whether any historical database records already contain IDs; live data was not inspected.

### 2.2 Customization fields

The actual `OrderItemCustomizationDto` and response DTO declare text, images, spotifyLink. `OrderService.snapshot()` validates those same capability names. `../server/src/common/pipes/global-validation.pipe.ts` has `whitelist: true` and `forbidNonWhitelisted: true`.

Contract-compatible item shape, using synthetic IDs:

```json
{
  "productId": "507f1f77bcf86cd799439011",
  "variantId": "507f191e810c19729de860ea",
  "quantity": 2,
  "customization": {
    "text": "Happy Birthday",
    "images": [
      "https://firebasestorage.googleapis.com/v0/b/example/o/custom.png?alt=media"
    ],
    "spotifyLink": "https://open.spotify.com/track/123"
  }
}
```

This is an illustrative DTO-compatible shape, not an assertion that those IDs exist. The complete request also requires customer/shipping and optionally billing/payment/metadata. Product snapshots, SKU, attributes, imageUrl, and client prices are not allowed item-request fields.

### 2.3 Pricing and variant images

`../server/src/modules/orders/services/order.service.ts` converts catalog/variant rupee prices using `Math.round(value * 100)`, validates precision/range, multiplies by quantity, and sums line subtotals. The mapper returns this pricing unchanged. All pricing fields use the same paise unit.

Current create computes `discount: 0`, `shippingFee: 0`, and `grandTotal: subtotal`. Nonzero shipping/discount fixtures can verify frontend display and arithmetic, but live calculation of those adjustments is not implemented by this create service.

The backend snapshots `imageUrl: variant?.imageUrl ?? primaryImageUrl(product.images)` after selecting by variantId. This is the **catalog variant image**. Personalization uploads belong in customization.images and are separate. Sending the valid variant ID is what allows the backend to store its own authoritative variant image; sending cart snapshot imageUrl is unnecessary and rejected.

### 2.4 Access token and idempotency

`../server/src/modules/orders/controllers/order.controller.ts` accepts optional Firebase Authorization and optional X-Order-Access-Token for POST, but requires UUID v4 Idempotency-Key. Its success status is 201.

The Order access service derives a 43-character token from the idempotency key when none is supplied. A supplied token must match its 43-character base64url pattern. Order create replay is scoped by access-token hash plus idempotency-key hash and rejects a changed request fingerprint. Backend fingerprinting sorts object keys recursively while preserving array order.

Frontend must retain the existing token header/storage and key fingerprint/retry architecture. Changing token scope between uncertain retries can affect backend replay identity; no identity redesign is proposed.

## 3. Findings and required fixes

| ID  | Severity | Evidence/current behavior                                                                                      | Required correction                                                                                                                      |
| --- | -------- | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| O01 | Blocker  | Variant schema disables _id; public catalog omits IDs; Order service requires them                             | Backend stable IDs, exposure, and data migration before frontend variant success can be claimed                                          |
| O02 | High     | getCartItemKey = productId::variantSku                                                                         | Identity includes canonical product, variant ID, normalized customization fingerprint                                                    |
| O03 | High     | addItem merges same product/SKU and overwrites customization                                                   | Different customizations remain independent; identical identity may merge quantity without overwriting another line                      |
| O04 | High     | readCartStorage repeats product/SKU merge and drops variantId                                                  | Versioned migration retains IDs and all distinct personalizations; legacy SKU-only lines need fresh verified resolution                  |
| O05 | High     | ProductHero/drafts/cart snapshots/selectors/variant buttons use SKU as identity                                | Use variant IDs for selection/storage/cart/API; SKU retained for display and carefully bounded legacy migration only                     |
| O06 | High     | prepareOrderItems throws even for active matched variant                                                       | Match fresh variant by ID, validate active status and effective variant/base price, then submit variantId                                |
| O07 | High     | Upload callbacks locate a line by product/SKU key                                                              | Stable per-line upload ownership after customization-aware identity refactor                                                             |
| O08 | High     | A key derived directly from current image source would change on upload replacement                            | Keep a stable line identity through local-to-remote image changes; do not strand callbacks or purchased-snapshot reconciliation          |
| O09 | Medium   | Undefined versus empty customization properties can differ at checks; unsupported empty fields cause rejection | Normalize effective nonempty customization before capability checks/body creation; preserve meaningful unsupported-data errors           |
| O10 | Medium   | Success renders only total, number, payment                                                                    | Add backend subtotal/shippingFee/discount/grandTotal using existing visual row styling; no layout redesign                               |
| O11 | Medium   | Success maps every non-cod payment to Partial COD                                                              | Explicit label mapping for typed methods; continue to leave UPI checkout disabled without gateway integration                            |
| O12 | Medium   | Success static Order confirmed wording ignores pending returned status                                         | Avoid conflating request success with backend confirmed status when changing result content                                              |
| O13 | Medium   | New line identity touches completeCheckout maps/image comparisons                                              | Subtract only submitted matching quantities; preserve new or edited lines during pending create                                          |
| O14 | Medium   | Body fingerprint reuse regex accepts non-v4 UUID-shaped keys; backend only permits v4                          | Validate reused key with backend-compatible UUID v4 pattern; preserve safe retries and existing key namespace                            |
| O15 | Medium   | Email validation checks whitespace before cleanAddress trims                                                   | Align validated normalization with payload cleaning to avoid avoidable form rejection                                                    |
| O16 | Medium   | Frontend accepts only Spotify track/playlist; backend DTO allows any open.spotify.com path                     | Clarify permitted product UX versus broader DTO; do not reject valid current product customization inadvertently                         |
| O17 | Medium   | Token storage failures are swallowed and token remains after logout                                            | Existing security/recovery behavior; do not silently alter access-token architecture while fixing cart/variants                          |
| O18 | Medium   | HTTP(S) legacy images render but nonrecognized hosts are treated as upload candidates requiring data URLs      | Handle migration/source validation explicitly; do not silently lose personalizations or strip successfully uploaded URLs                 |
| O19 | Medium   | Existing tests explicitly assert merging, dropped variantId, and valid-variant blocking                        | Update fixtures/assertions and add requested independent-line/variant/image/pricing scenarios; baseline green is not target verification |
| O20 | Low      | Registered checkout draft is not active form state; SKU-era docs/comments are stale                            | Do not add new state systems; record changed contracts/migration and update current docs after implementation                            |

O08 is a refactor hazard, not a claim that the current SKU-only key changes on upload. Current key is stable but cannot isolate personalized copies. The corrected architecture must satisfy both isolation and stability.

## 4. Existing reliable behavior to preserve

- No order POST before valid RHF/Zod contact and conditional billing validation.
- Same-as-shipping billing uses a discriminated schema so blank hidden billing does not block.
- Product add pre-saves the proposed bag before Redux dispatch.
- Checkout fetches unique fresh product slugs and verifies all lines before uploading.
- Customization is copied from product drafts into cart; arrays/attributes are copied on add.
- Local data URLs survive reload; object URLs are preview-only and revoked by owners.
- Images within a line use Promise.allSettled; completed sibling URLs are saved even if a sibling fails.
- Recognized Firebase HTTPS URLs skip reupload; partial upload retry attempts remaining local sources.
- Explicit latest-cart save occurs after upload/preparation but before order POST.
- HTTP retry UUID is generated from the finalized request, including uploaded URLs, not upload session ID.
- Synchronous inFlight lock prevents rapid same-modal duplicate submits; close controls block pending work.
- API failures retain entered form/cart/key, and finally releases disabled/loading UI.
- Response token is saved, matching purchased quantities are reconciled, and orphan drafts are cleaned.
- Guest access header, Firebase bearer interceptor, endpoint, and response envelope remain centralized.

Firebase rules and live bucket acceptance were not inspected. Existing upload timeout is 90 seconds including URL resolution; SDK retry limits are 60/30 seconds. No frontend remote-object deletion exists for abandoned uploads.

## 5. Proposed implementation order after prerequisite approval

1. Add stable variant ObjectIds in backend product persistence, expose them publicly, and provide a reviewed migration preserving existing IDs/stock/admin data. No live migration should execute implicitly.
2. Extend frontend product/cart types and product selection/draft restoration to variant IDs. Restrict SKU lookup to unambiguous migration against a fresh catalog, never substitute a SKU as an API ID.
3. Add normalized customization identity and stable persisted cart line IDs. Coordinate reducer/actions/selectors/list keys/storage migration and upload callbacks. Preserve same-identity quantity accumulation and independently customized lines.
4. Replace checkout's variant blocker with fresh canonical-ID validation and correct effective-price validation. Build only DTO fields, retaining customization.images and required productId.
5. Preserve per-line upload URL replacement, failure isolation, no-reupload retry, explicit durability, token scope, and idempotency ordering.
6. Expand existing success detail rows with backend pricing and explicit payment labels. Keep rupee estimates separate from paise response formatting, with exactly one conversion at presentation.
7. Update tests and add requested scenario coverage, strict request-shape tests, storage migration, partial failure, response/retry/header tests, quantity reconciliation, and nonzero response adjustments.
8. Run typecheck, scoped lint, deterministic suites and, when a disposable test browser/server is available, intercepted browser verification. Report live integration separately from fixtures.

## 6. Breaking changes and migration notes (planned, not applied)

| Change                                       | Compatibility requirement                                                                                                 |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Public product variants gain IDs             | Backend schema/API prerequisite; frontend must not guess absent IDs                                                       |
| Variant selection uses IDs                   | Preserve display SKU; restore old saved SKU only through unambiguous fresh matching                                       |
| Cart identity incorporates customization     | New storage version; no collapse of distinct legacy personalizations; already-overwritten old content cannot be recovered |
| Cart variantId retained                      | Legacy missing-ID records cannot become valid through syntax-only conversion                                              |
| Image replacement uses stable line identity  | Persist identity through reload; maintain current customization contents separately from initial identity fingerprint     |
| Customization remains images[]               | No breaking Order customization DTO change; singular image would require a separate explicit backend/UI decision          |
| Prices remain backend paise / catalog rupees | No API unit change; never reinterpret 59900 paise as ₹59900                                                               |
| Pending idempotency/token keys               | Keep existing key names and semantics; avoid wiping uncertain accepted requests during migration                          |
| Product variant database migration           | Preserve preexisting IDs; assign missing IDs once; dry-run/backup/review before any production write                      |

No admin code, backend source, or database has been modified. The backend prerequisite is outside the current writable frontend root and requires explicit approval before writes.

## 7. Verification baseline and scenario checklist

Executed before application edits:

```powershell
node --test tests/product-workflow-regression.cjs
```

**19 passed, 0 failed.** This file imports the seven checkout regression tests, so the run includes those tests. Initial sandbox attempt failed with spawn EPERM; approved outside-sandbox rerun passed. Test adapters/stubs do not create real orders or upload real Firebase objects.

Passing baseline includes behavior that the requested changes must intentionally replace: customized copies merge, old variantId is discarded, and valid variant checkout is blocked. It is not an all-scenarios-passed deliverable.

| Requested scenario                          | Current evidence                                                                                 | Required post-fix check                                                                                   | Status                                                |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| 1: One product + text                       | Existing permission/item tests support plain-product text payload                                | Assert one prepared item with exact text; intercepted submit and success                                  | Not target-verified                                   |
| 2: Three products + different customization | Current helper maps per-item customization; no dedicated requested three-product end-to-end test | Assert all three independent prepared values/uploads/success result                                       | Not target-verified                                   |
| 3: Same variant + different customization   | Reducer/test currently merge and overwrite; IDs unavailable                                      | Two independent lines after add/reload/upload, two API items using same real variantId                    | Fails current desired behavior; blocked prerequisite  |
| 4: Variant with image                       | Backend snapshot chooses variant image when ID resolves; frontend blocks variants                | Valid variantId request and backend response imageUrl match fresh variant image                           | Blocked prerequisite                                  |
| 5: No customization                         | Existing ordinary-item test confirms canonical product ID and omission                           | Intercepted full submission and real backend integration where authorized                                 | Preparation covered; full target verification pending |
| 6: Shipping + discount                      | Current backend create always sets both zero; current success omits breakdown                    | Fixture subtotal+shipping-discount=grandTotal in paise; render corresponding rupees and no 100× inflation | Missing UI breakdown; nonzero live calculation absent |

The existing checkout browser harness was inspected, not executed for this audit. No running app/debug browser or database contents are asserted. No live backend request, production order, upload permission, or migration test is claimed.

## 8. Deliverable status and approval needed

- Audit report: this file, completed before application edits.
- Fixed code: not yet edited because valid variant IDs cannot be supplied by current backend.
- Modified files this turn: only `docs/frontend-order-workflow-audit.md`.
- Breaking API changes/migration notes: prerequisites and planned compatibility requirements above, not executed changes.
- All-six-scenarios verification: pending implementation; no fabricated pass claims.

Approval needed: allow work in sibling `../server` to add/expose stable product variant IDs and prepare a migration, while preserving the actual images[] Order contract, existing access-token/idempotency architecture, and frontend layout. Live database migration is a separate operation and should not be performed without target-specific approval.

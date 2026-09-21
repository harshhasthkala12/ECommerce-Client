# Production pricing, shipping and discounts

This change is limited to money units, the static shipping rule, discount quoting and the existing checkout/success pricing UI. SKU selection, PDP components, cart identity, customization/upload ownership, variant snapshot fields, authentication, admin code, order numbering, guest access tokens and scoped order idempotency are unchanged.

## Audit and root cause

| Area                                                            | Finding                                                                                                                              | Change                                                                                                                                      |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Backend `src/modules/orders/utils/order-pricing.util.ts`        | `variantPriceToPaise()` multiplied catalog prices by 100 before snapshots, line totals and pricing were stored. ₹599 became `59900`. | `validateVariantPrice()` validates and returns nonnegative safe integer **rupees**, without conversion.                                     |
| Backend `src/modules/orders/services/order.service.ts`          | Snapshot creation used the converted value. Shipping/discount were paise-based environment adjustments.                              | Snapshot prices and totals remain rupees; static shipping and verified discounts replace those adjustments.                                 |
| Backend mapper/response DTO/schema                              | Mapper passed stored pricing through; DTO documented paise. Schema already required integer money.                                   | No mapper scaling; DTO documents rupees. Existing integer validation remains. Only an optional applied-discount snapshot is added to Order. |
| Frontend `src/features/checkout/components/CheckoutSuccess.tsx` | Dividing API pricing by 100 masked the backend mismatch.                                                                             | Display backend amounts directly; zero shipping is FREE and discount has a minus sign.                                                      |
| Frontend `src/features/cart/store/cart-selectors.ts`            | Estimated subtotal multiplied by 100 and divided back after summing.                                                                 | Sum `price * quantity` directly in rupees. Cart identity/reducers/storage remain unchanged.                                                 |
| Frontend `src/features/checkout/components/CheckoutModal.tsx`   | Summary displayed only an estimated subtotal.                                                                                        | Preserve the popup layout/styles and add shipping, discount, total and inline Apply/Remove controls.                                        |
| Existing catalog helper `src/lib/product.ts`                    | Its multiplication checks decimal precision and returns a **boolean**, not a scaled price. Currency formatting consumes rupees.      | Intentionally unchanged: it is not an inflation path and changing it would alter PDP validation.                                            |
| Existing Discount collection                                    | Actual MongoDB collection is `discounts`, with `discountId`, `title`, modes/type/value/status and date fields.                       | Read-only exact lookup; no Discount schema/admin/index changes or new collection.                                                           |

The configured database contained zero orders during the read-only inspection. No orders or discounts were created/updated in that database for verification. Its sampled `TEAMHHK3176` code was STOPPED and remains STOPPED.

## Money contract and shipping

All **new orders and discount quotes** use safe integer INR rupees. Catalog prices used for orders must be whole rupees; fractional prices are rejected rather than silently rounded or inflated. The Product schema itself is not changed.

```ts
subtotal = sum(variantSnapshot.price * quantity);
shippingFee = subtotal < 999 ? 40 : 0;
discount = Math.min(validatedDiscountAmount, subtotal);
grandTotal = subtotal + shippingFee - discount;
```

Shipping uses subtotal **before discount**. A ₹999 subtotal remains free shipping even when a discount reduces merchandise payable below ₹999. Discounts never reduce shipping or make payable negative. Fractional percentage discounts are rounded **down** to whole rupees using exact integer arithmetic: `floor(699 * 50 / 100) = 349`. The percentage division is mathematics, not a paise conversion.

| Item price / quantity | Subtotal | Shipping | Discount | Grand total |
| --------------------- | -------: | -------: | -------: | ----------: |
| ₹349 × 1              |     ₹349 |      ₹40 |       ₹0 |        ₹389 |
| ₹349 × 2              |     ₹698 |      ₹40 |       ₹0 |        ₹738 |
| ₹599 × 1              |     ₹599 |      ₹40 |       ₹0 |        ₹639 |
| ₹998 × 1              |     ₹998 |      ₹40 |       ₹0 |      ₹1,038 |
| ₹999 × 1              |     ₹999 |     FREE |       ₹0 |        ₹999 |
| ₹699 with 50% FLAT    |     ₹699 |      ₹40 |     ₹349 |        ₹390 |

Cart displays a merchandise subtotal; it should equal the order's subtotal for unchanged catalog prices. The checkout grand total additionally includes shipping and an applied code. Without a code, the popup shows an estimate from cart prices and the static shipping rule. With a code it uses the backend quote. Success always uses the order response, never the cart or quote.

## Authoritative discount API

### `POST /orders/validate-discount`

Public endpoint within the existing Orders controller/security setup. No new authentication mechanism. The shared frontend Axios client still supplies existing optional Firebase Authorization. No order access token or order idempotency header is needed to quote; quoting creates no order and grants no order access.

```json
{
  "discountCode": "TEAMHHK3176",
  "checkoutSessionId": "86b155a8-7ce8-4fb6-81bd-f183caee6478",
  "items": [{ "variantSku": "HHK-267-001", "quantity": 1 }]
}
```

The backend resolves items against fresh active catalog SKUs with the same availability/quantity/snapshot checks as creation. Clients cannot submit a discount amount, price or product snapshot. Global whitelist validation rejects extra fields. The code is a string and is **not trimmed, lowercased or uppercased**. Its title lookup uses binary `simple` collation and then checks equality.

Example response for an ACTIVE, currently valid FLAT/PERCENTAGE 50 code and a ₹699 SKU:

```json
{
  "success": true,
  "timestamp": "2026-09-17T12:00:00.000Z",
  "data": {
    "pricing": {
      "currency": "INR",
      "subtotal": 699,
      "shippingFee": 40,
      "discount": 349,
      "grandTotal": 390
    },
    "appliedDiscount": {
      "discountId": "DISC-0001",
      "title": "TEAMHHK3176",
      "discountMode": "FLAT",
      "discountType": "PERCENTAGE",
      "value": 50
    },
    "discountQuote": "<checkout UUID>.<server HMAC signature>"
  }
}
```

The quote in this example is illustrative; submit the actual opaque string returned by the server. Only the five specified discount fields are exposed. Status, dates and admin/private fields are not returned or copied into the order.

### Code validation and errors

Status must be exactly ACTIVE. Both dates must exist and be valid, with inclusive `startAt <= now <= endAt`. Mode/type must be one of the supported combinations, value a nonnegative safe integer and percentage no greater than 100. Invalid definitions fail closed.

| Situation                                                                 | HTTP 400 message                                           | Error code                |
| ------------------------------------------------------------------------- | ---------------------------------------------------------- | ------------------------- |
| Exact title not found, wrong case or added spaces                         | Invalid discount code                                      | `DISCOUNT_NOT_FOUND`      |
| STOPPED                                                                   | This discount code is inactive                             | `DISCOUNT_STOPPED`        |
| EXPIRED                                                                   | This discount has expired                                  | `DISCOUNT_EXPIRED`        |
| SCHEDULED                                                                 | This discount is not active yet                            | `DISCOUNT_SCHEDULED`      |
| Other status, invalid/missing dates, outside window or invalid definition | This discount is unavailable                               | `DISCOUNT_UNAVAILABLE`    |
| Code without quote, quote without code or malformed quote                 | Please apply the discount code before placing your order   | `DISCOUNT_QUOTE_REQUIRED` |
| Forgery or changed cart/pricing/discount definition/date window           | Discount details have changed. Please apply the code again | `DISCOUNT_QUOTE_INVALID`  |

Errors use the existing `{success:false,timestamp,path,statusCode,message,errorCode}` envelope. Axios exposes the message to the popup. Network/server validation failures show “Could not validate the discount. Please retry.” Unsuccessful Apply never submits an order or uploads customization.

### Calculation modes

| Mode | Type       | Selection                                  | Discount before subtotal cap                            |
| ---- | ---------- | ------------------------------------------ | ------------------------------------------------------- |
| FLAT | AMOUNT     | Configured value                           | Value in rupees; 100 → ₹100                             |
| FLAT | PERCENTAGE | Configured value                           | `floor(subtotal * value / 100)`; 800 × 50% → ₹400       |
| UPTO | AMOUNT     | Checkout-locked integer `r` in `[0,value]` | `r` rupees; selected 137 → ₹137                         |
| UPTO | PERCENTAGE | Checkout-locked integer `r` in `[0,value]` | `floor(subtotal * r / 100)`; 1000 × selected 27% → ₹270 |

### Stable UPTO selection and signed quotes

`OrderDiscountService` derives a cryptographically keyed pseudorandom selection from checkout UUID and the five-field discount definition. HMAC SHA-256 uses the existing `orderAccessSecret` with **separate discount domain prefixes**; the existing access-token service is not changed. Rejection sampling avoids modulo bias. The same checkout/code/definition always yields the same selection, including across retries, reloads, replicas and server restarts with the same secret. No new MongoDB collection, migration or process-local quote cache is needed.

The quote HMAC binds the UUID, sorted SKU/quantity lines, authoritative pricing, five-field discount snapshot and validity dates. Changing browser amounts cannot produce a valid signature. Creation rereads the collection, verifies current status/window/definition, resolves fresh prices and compares the signed quote using `timingSafeEqual`. A changed price/cart/definition is rejected, not silently charged at another quote amount. Customization fields and local-to-uploaded image URL changes do not change merchandise pricing or reroll the selection.

Removing/editing/reapplying a code retains the checkout UUID. Changing quantities invalidates the displayed quote; reapplication uses the same locked selection (a percentage amount can change with subtotal). A new checkout after successful completion starts a new UUID. Secret rotation invalidates outstanding quotes; users can reapply. Validity is governed by the existing discount date window and current definition, not an additional invented expiry.

This locks one session; it does not prevent a user starting a distinct checkout session. No new customer identity/authentication or coupon usage-limit policy is introduced.

## Order submission and persistence

Existing create body and headers are unchanged when no discount is applied. An applied code adds only:

```json
{
  "discountCode": "TEAMHHK3176",
  "discountQuote": "<the exact backend quote>"
}
```

These accompany the existing `customer`, `shipping`, optional `billing`, `items` and `paymentMethod`. Items still contain only SKU, quantity and their own customization. The frontend never submits `discount`, a picked percentage, subtotal or grand total.

The optional Order `appliedDiscount` subdocument has `_id:false` and only the five snapshot fields. Pricing uses the quote's validated amount. Mapper explicitly whitelists the five fields for create/list/detail/history. A quote is not persisted as an order access credential.

The existing idempotency fingerprint includes the optional code/opaque quote as ordinary request fields. Exact stored-order replay happens **before** catalog/discount validation: a retry of a completed order retains its stored pricing even if the code later stops/expires or catalog changes. New creations revalidate. Guest token hashing/derivation, authenticated customer linkage, order numbering and insertion-race handling are not modified.

```mermaid
sequenceDiagram
  participant UI as Checkout popup
  participant Storage as Tab sessionStorage
  participant API as Nest Orders API
  participant Catalog as Products / discounts
  participant Orders as Order repository
  UI->>Storage: Retain checkout UUID + exact code
  UI->>API: POST /orders/validate-discount (SKU, quantity)
  API->>Catalog: Fresh variants; exact ACTIVE code + dates
  API-->>UI: Rupee pricing + signed stable quote
  UI->>Storage: Persist quote unchanged
  UI->>API: POST /orders + original headers + code/quote
  API->>Orders: Existing scoped idempotency lookup
  alt Exact completed-order replay
    Orders-->>API: Original stored order
  else New order
    API->>Catalog: Resolve fresh SKUs and revalidate code/quote
    API->>Orders: Integer rupees + five-field discount snapshot
  end
  API-->>UI: Authoritative order + existing guest token
  UI->>Storage: Clear discount session after success
```

## Frontend state and UI

`useCheckoutDiscount()` owns exact code, quote, checkout UUID, loading and messages separately from existing delivery/payment form state. `hhk.checkout.discount.v1` in **sessionStorage** retains code, UUID, SKU/quantity signature and quote within the tab across reloads. Quotes are removed after successful checkout. This adds no changes to existing cart/draft/token/submission storage keys.

Apply uses a synchronous request lock, displays a spinner, disables code controls and Place Order until validation completes. Editing/removing immediately clears the applied quote; Remove recalculates zero discount and static shipping. Quote amounts are never recalculated by frontend percentage/random logic. Loading, uploads, form changes, retry and rerender do not call Apply automatically or modify the quote. Async attempt invalidation avoids applying an obsolete edited request. Cart signature comparison prevents a quote for different SKUs/quantities being displayed as active.

Applied success and validation messages use an accessible live region. Enter within the code field applies the code instead of accidentally submitting the order. Input retains the existing border/background/rounded style and disables auto-capitalization/spellcheck so case-sensitive codes are preserved. Existing popup focus trap, overlay, animation, responsive grid, scrolling and success/continue-shopping controls remain intact.

## Deployment and compatibility

- Deploy frontend and backend together: new monetary API values are **rupees**, not paise. Any other consumer must remove its Order `/100` conversion. Snapshot fields/SKUs are unchanged.
- No Product/Discount schema change, admin write, order renumbering, access-token change, index creation or database migration occurs.
- Obsolete `ORDER_SHIPPING_FEE_PAISE` / `ORDER_DISCOUNT_PAISE` settings are no longer consumed/validated as pricing configuration. Shipping is fixed and discounts require a validated collection code. No new environment variable is required.
- Catalog variants used for orders must have integer rupee prices. The existing Product schema/PDP still accept their prior catalog shapes; invalid fractional order prices are rejected clearly by the backend.
- Historical reads and exact legacy replays are unchanged; do not infer units from the size of an amount. Other environments with pre-existing paise orders need an explicit separately approved monetary-data reconciliation before treating those historical values as rupees. The inspected configured database has no such orders.

## Modified file reference

Backend paths are relative to `website/server`; frontend paths relative to `website/client`.

| Backend file                                                                                                    | Responsibility                                                                       |
| --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `src/modules/orders/utils/order-pricing.util.ts`                                                                | Integer rupee validation, shipping, capped discount, safe totals                     |
| `src/modules/orders/services/order-discount.service.ts`                                                         | Existing collection lookup, four modes, stable selection, signed quote verification  |
| `src/modules/orders/dto/validate-discount.dto.ts`                                                               | Quote request validation/Swagger                                                     |
| `src/modules/orders/dto/create-order.dto.ts`                                                                    | Optional exact code/opaque quote                                                     |
| `src/modules/orders/dto/order-response.dto.ts`                                                                  | Rupee docs, quote response, whitelisted applied-discount response                    |
| `src/modules/orders/controllers/order.controller.ts`                                                            | New public validation route                                                          |
| `src/modules/orders/services/order.service.ts`                                                                  | Reuse SKU snapshot resolution, validate quote before new writes                      |
| `src/modules/orders/interfaces/order.interface.ts`                                                              | Rupee snapshot documentation, applied-discount type                                  |
| `src/modules/orders/schemas/order.schema.ts`                                                                    | Optional five-field order discount snapshot                                          |
| `src/modules/orders/mappers/order.mapper.ts`                                                                    | Applied-discount whitelist                                                           |
| `src/modules/orders/orders.module.ts`                                                                           | Discount service registration                                                        |
| `src/config/configuration.ts`, `src/config/validation.ts`                                                       | Remove obsolete paise adjustments                                                    |
| `src/modules/orders/utils/order-pricing.util.spec.ts`                                                           | Price/quantity/shipping/cap/overflow regression                                      |
| `src/modules/orders/services/order-discount.service.spec.ts`                                                    | Modes, exact examples, statuses/dates, tampering, retry/replica stability            |
| `src/modules/orders/services/order.service.spec.ts`, `src/modules/orders/controllers/checkout.workflow.spec.ts` | Update old paise expectations; retain SKU/customization/token/idempotency assertions |

| Frontend file                                                          | Responsibility                                                       |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `src/features/cart/store/cart-selectors.ts`                            | Direct rupee subtotal                                                |
| `src/features/checkout/checkout-discount.storage.ts`                   | Tab-scoped quote persistence and cart signature                      |
| `src/features/checkout/use-checkout-discount.ts`                       | Apply/remove/loading/session lifecycle                               |
| `src/features/checkout/components/CheckoutModal.tsx`                   | Inline code controls, complete pricing, submit exact quote           |
| `src/features/checkout/components/CheckoutSuccess.tsx`                 | Direct authoritative rupee display                                   |
| `src/services/order/order.service.ts`                                  | Shared Axios validation call; create headers unchanged               |
| `src/types/order.ts`                                                   | Quote/discount types and rupee contract                              |
| `tests/order-sku-workflow.cjs`                                         | Real frontend Axios → Nest HTTP/DTO/service/schema integration       |
| `tests/checkout-discount-regression.cjs`                               | Storage and exact validation service contract                        |
| `tests/product-workflow-regression.cjs`                                | New rupee fixtures; existing PDP/cart/customization checks           |
| `tests/checkout-browser.mjs`                                           | Status UI, Remove/reapply, stable quote through uploads/reload/retry |
| `docs/order/SKU_ORDER_WORKFLOW.md`, `docs/order/PRODUCTION_PRICING.md` | Current contract and this audit/reference                            |

## Verification

| Requirement                                                      | Evidence                                                                                  |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| ₹349 / 2 × ₹349 / ₹599 preserved in API/storage                  | Pricing unit tests and real HTTP/schema assertions                                        |
| ₹998 → ₹40; ₹999 → FREE; threshold before discount               | Pricing/discount unit tests and real HTTP orders                                          |
| Exact case-sensitive code, required dates and all status errors  | Raw lookup assertions, unit tests, real validation HTTP requests, browser status messages |
| FLAT AMOUNT/PERCENTAGE                                           | Unit examples and real quote-to-order HTTP tests                                          |
| UPTO AMOUNT/PERCENTAGE stable                                    | Unit repeat/replica checks, real create/idempotency tests and both browser modes          |
| No client discount manipulation                                  | Extra-field DTO rejection and signed-quote forgery/cart/price/definition tests            |
| Displayed quote equals stored/returned total                     | HTTP integration and browser backend-quote display checks                                 |
| Remove resets discount                                           | Browser Remove/reapply checks and storage tests                                           |
| No reroll on rerender, upload, retry or reload                   | Browser asserts no additional validation calls and identical quote/body/idempotency key   |
| PDP variants/Add to Cart/SKU/customization unchanged             | Existing product workflow regression and browser tests                                    |
| Admin/Product schema/numbering/token/idempotency logic unchanged | Scoped diff inspection; existing backend access/repository/workflow tests                 |

Run frontend checks from `client`:

```powershell
npm run typecheck
node tests/product-workflow-regression.cjs
node tests/order-sku-workflow.cjs
node tests/checkout-discount-regression.cjs
```

Run backend checks from `server`:

```powershell
node node_modules/typescript/bin/tsc --project tsconfig.build.json --noEmit --incremental false
node node_modules/jest/bin/jest.js --runInBand src/modules/orders src/modules/product src/modules/customers
```

Browser scripts require an isolated frontend, the read-only fixture catalog, and disposable Chrome debugging on port 9224. All browser order/upload/quote requests are intercepted. Run product and checkout scripts sequentially, then repeat checkout with `DISCOUNT_TEST_TYPE=AMOUNT` (default PERCENTAGE). No live order is created by these tests.

The full backend suite also contains a pre-existing unrelated `AuthenticatedCustomerService` test failure: its mock lacks `customers.findOne`. Authentication source/tests are outside this change and remain untouched. Scoped Order/Product/Customer suites pass; do not report the unrelated full suite as green.

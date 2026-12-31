# Ecommerce Technical Audit Report — Pixel Tracking, Events, Action Buttons & Data Capture

**Workspace Audited:** `c:\Users\HP\Downloads\Hhk\website\client`  
**Audit Date:** 2026-12-10  
**Audit Scope:** Read-only code & static verification audit of the Next.js storefront (`client`). No application files were modified.  
**Scope Boundary Note:** A sibling `../server` directory exists outside the active workspace sandbox and returned `PermissionDenied` on directory access; therefore, NestJS backend controllers, database models, PhonePe webhook handlers, and any backend-side Meta CAPI implementation could not be inspected directly and are explicitly flagged where server verification is required.

---

## Status Classification Legend

Every finding in this report uses the following mandatory verification labels:

- **VERIFIED WORKING**: Verified via code inspection and/or passing unit/regression tests run during this audit.
- **VERIFIED BROKEN**: Confirmed defective in source code or failing in static/test execution.
- **PARTIALLY IMPLEMENTED**: Code exists, but has missing parameters, incomplete triggers, dead paths, or relies on unverified external configuration.
- **NOT IMPLEMENTED**: Absent from the codebase.
- **REQUIRES LIVE TESTING**: Code appears wired, but actual browser execution, DOM behavior, network requests, or third-party script execution requires running the live app.
- **REQUIRES EXTERNAL DASHBOARD VERIFICATION**: Depends on external SaaS/container configuration (e.g., GTM container tags/triggers/variables, Meta Events Manager, GA4 DebugView, Google Ads, Firebase Console) not present in this repository.

---

## 1. Executive Summary

The storefront (`client`) is a Next.js 16 (App Router) + React 19 + TypeScript ecommerce application backed by an external NestJS API (`NEXT_PUBLIC_API_URL`), Firebase Auth/Storage, and PhonePe UPI/Partial-COD payments.

### Why Pixel Events, Action Buttons, and Funnel Tracking Are Failing

1. **Meta Pixel Is Not Directly Initialized Anywhere in Code (`PARTIALLY IMPLEMENTED` / `REQUIRES EXTERNAL DASHBOARD VERIFICATION`)**  
   - The application does **not** load `fbevents.js` or call `fbq(...)` anywhere in `src/`. Instead, `src/app/layout.tsx` (lines 24, 40) loads **only Google Tag Manager** via `@next/third-parties/google` (`<GoogleTagManager gtmId={gtmId} />`) and pushes GA4-formatted events (`page_view`, `view_item`, `view_item_list`, `search`, `add_to_wishlist`, `add_to_cart`, `remove_from_cart`, `begin_checkout`, `purchase`) to `window.dataLayer`.  
   - Environment variables `NEXT_PUBLIC_META_PIXEL_ID`, `NEXT_PUBLIC_GA4_ID`, and `NEXT_PUBLIC_GOOGLE_ADS_ID` are defined in `.env` and `.env.example`, **but are never read anywhere in `src/`**. Per `docs/analytics-setup.md` (lines 36–38), all Meta Pixel, GA4, and Google Ads tags must be configured manually inside the external GTM workspace.  
   - Even in `docs/analytics-setup.md` (lines 149–188), GTM instructions for Meta Pixel cover **only Base Pixel initialization, `PageView`, and `Purchase`**. There are no documented GTM Meta tags or payload translations (`content_ids`, `content_type`, `contents`) for `ViewContent`, `AddToCart`, `InitiateCheckout`, `AddPaymentInfo`, `Search`, `AddToWishlist`, `CompleteRegistration`, or `Lead`.

2. **Conversion (`Purchase`) Tracking Is Critically Broken for Online Payments (`VERIFIED BROKEN`)**  
   - In `src/features/checkout/components/CheckoutModal.tsx` (line 414), `trackPurchase(response.order)` executes **immediately after `orderService.createOrder(...)`**, **before** checking `if (isOnlinePaymentMethod(values.paymentMethod))` (line 415) and redirecting to PhonePe (`window.location.href = tokenUrl`).  
   - Consequently, **abandoned, failed, or expired UPI / Partial COD payments still fire `purchase`** and mark the `orderNumber` as already tracked in `localStorage` (`hhk.analytics.purchases.v1`).  
   - Conversely, `src/features/payment/components/PaymentStatusPage.tsx` (lines 140–148) — the actual confirmation screen when PhonePe returns `state === "COMPLETED"` — **never fires `trackPurchase(...)`** and lacks the full `OrderResponse` items/pricing snapshot needed to emit a valid purchase payload.

3. **No Meta Conversions API (CAPI), Event Deduplication IDs, or Attribution Capture (`NOT IMPLEMENTED`)**  
   - There is **zero** server-side Meta CAPI integration in the client codebase (and no `event_id` parameter on `dataLayer` events other than `transaction_id` on `purchase`).  
   - `_fbp` and `_fbc` cookies, `fbclid`, `gclid`, and `utm_*` marketing attribution parameters are **never captured, persisted, or attached to orders** (the only `utm_` reference in `src/` is `src/lib/seo.ts` line 287 stripping `utm_*` from SEO canonical checks).

4. **Missing Standard Funnel Events (`NOT IMPLEMENTED` / `PARTIALLY IMPLEMENTED`)**  
   - `AddPaymentInfo`, `CompleteRegistration`, and `Lead` are **not implemented anywhere**.  
   - `Search` (`SearchTracker`) only fires on `/search?q=...`, missing header autocomplete product clicks (`src/components/layouts/Search/Search.tsx`) and `/products?search=...` catalog filter searches.  
   - `ViewContent` (`ProductViewTracker`) only fires once on PDP mount (`ProductHero.tsx` line 99) and does not re-fire when the user switches variants, and may fire with the initial default variant before `localStorage` restores a previously chosen variant.

5. **Broken, Dead, or Missing Interactive Buttons & Routes (`VERIFIED BROKEN` / `NOT IMPLEMENTED`)**  
   - **Footer Newsletter Form** (`src/components/layouts/Footer/Footer.tsx` lines 158–179): Uses `<form action="/" method="get">` with no `onSubmit` handler, no input `name`, no API call, and no tracking — submitting reloads `/` and drops the email.  
   - **Mobile Menu "Orders" Link** (`src/config/navigation.ts` line 93 & `MobileMenu.tsx` lines 183–206): Links to `/account/orders`, which does **not** exist in `src/app/` (404 Not Found).  
   - **Product Card Quick-Add Button** (`src/components/home/ProductShelf/ProductCardCartButton.tsx`): Completely unused/orphaned from `ProductCard.tsx`, and its internal `createCartItem(product)` call omits `selectedVariant`, which guarantees `cartItem === null` and leaves the button permanently disabled ("Unavailable").  
   - **Gift Hampers** (`src/app/hampers/page.tsx` & `src/components/hamper/HamperCard.tsx`): Rendered from static `mockHampers`, with no detail page, no link, no Add-to-Cart action, and no tracking.  
   - **Buy Now & PDP Quantity Selector**: Not implemented anywhere (`ProductInfo.tsx` only has `Add to bag` with hardcoded `quantity: 1`).

6. **Critical Security & Credential Exposure (`VERIFIED BROKEN` — P0)**  
   - `.env` and `src/lib/email/transporter.ts` (lines 29–64) store SMTP credentials (`NEXT_PUBLIC_SMTP_HOST`, `NEXT_PUBLIC_SMTP_PORT`, `NEXT_PUBLIC_SMTP_USER`, `NEXT_PUBLIC_SMTP_PASS`), `NEXT_PUBLIC_ADMIN_ACCOUNT`, and `NEXT_PUBLIC_EMAIL_TRIGGER_SECRET` under `NEXT_PUBLIC_` prefixes.  
   - `src/features/checkout/components/CheckoutModal.tsx` (lines 179–198, `"use client"`) reads `process.env.NEXT_PUBLIC_EMAIL_TRIGGER_SECRET`, **prints it to the browser console (`console.log(secret)` on line 181)**, and sends it in the `"x-email-secret"` header from the browser to `/api/send-order-email`, exposing the secret in the client JS bundle and allowing unauthenticated spam/abuse of the email route.

---

## 2. Existing Technology Stack

| Layer | Technology / Library | Evidence / Location | Status |
|---|---|---|---|
| Frontend Framework | Next.js `16.2.12` (App Router), React `19.2.4`, TypeScript `5.9.3` | `package.json` lines 31–35, 55 | `VERIFIED WORKING` |
| Styling | Tailwind CSS `^4`, `lucide-react`, `@iconify/react`, `react-icons` | `package.json` lines 18, 29, 36, 54 | `VERIFIED WORKING` |
| State Management | Redux Toolkit `^2.12.0` (`cart`, `auth`, `wishlist`, `checkout`, `payment`, `ui`) | `src/store/store.ts`, `src/store/provider.tsx` | `VERIFIED WORKING` |
| Data Fetching | `@tanstack/react-query` `^5.101.4`, Axios `^1.19.0` | `src/providers/QueryProvider.tsx`, `src/services/api/api.ts` | `VERIFIED WORKING` |
| Forms & Validation | `react-hook-form` `^7.84.0`, `zod` `^4.4.3`, `@hookform/resolvers` | `package.json` lines 17, 36, 40; `CheckoutModal.tsx` | `VERIFIED WORKING` |
| Authentication & Storage | Firebase `^12.18.0` (Phone OTP Auth + invisible reCAPTCHA + Storage image upload) | `src/lib/firebase/client.ts`, `auth.ts`, `storage.ts` | `REQUIRES LIVE TESTING` |
| Payment Gateway | PhonePe via NestJS backend (`/payments/phonepe/initiate`, `/payments/phonepe/status/:orderNumber`) | `src/services/payment/payment.service.ts`, `PaymentStatusPage.tsx` | `REQUIRES LIVE TESTING` |
| Tag Management / Analytics | `@next/third-parties/google` (`GoogleTagManager`), `window.dataLayer` | `src/app/layout.tsx`, `src/lib/gtm.ts`, `src/lib/analytics.ts` | `PARTIALLY IMPLEMENTED` |
| Meta Pixel / GA4 / Google Ads | Configured via external GTM container (not directly in app code) | `docs/analytics-setup.md`, `.env.example` | `REQUIRES EXTERNAL DASHBOARD VERIFICATION` |
| Meta CAPI (Server-Side) | None discovered in `client` | `src/app/api/*` (only `send-order-email`) | `NOT IMPLEMENTED` |
| Email Notifications | Next.js Route Handler (`/api/send-order-email`) + `nodemailer` `^10.0.10` | `src/app/api/send-order-email/route.ts`, `src/lib/email/transporter.ts` | `VERIFIED BROKEN` (Security/Timing) |
| Cookie Utility | `js-cookie` `^3.0.8` | `src/lib/browser-cookies.ts` (unused anywhere) | `PARTIALLY IMPLEMENTED` (Dead helper) |
| External Backend | NestJS API (`NEXT_PUBLIC_API_URL`) | `src/config/env.ts` line 13, `../server` (inaccessible in sandbox) | `REQUIRES SERVER CODEBASE ACCESS` |

---

## 3. Pixel Implementation Status

All browser tracking in this codebase emits GA4-style objects to `window.dataLayer` (`src/lib/gtm.ts`). **No direct `fbq(...)`, `fbevents.js`, `gtag(...)`, or Meta CAPI code exists anywhere in the storefront.**

| Event (Meta / GA4) | Implemented | Trigger | Parameters | Status | File Location |
|---|---|---|---|---|---|
| **Meta Pixel Init (`fbq('init')`)** | External GTM only | GTM container load (`NEXT_PUBLIC_GTM_ID`) | `NEXT_PUBLIC_META_PIXEL_ID` exists in `.env` but is unread by app code | `REQUIRES EXTERNAL DASHBOARD VERIFICATION` | `src/app/layout.tsx` L24, L40; `docs/analytics-setup.md` L150–159 |
| **GTM Base Loader (`gtm.js`)** | Yes | RootLayout renders `<GoogleTagManager gtmId={gtmId} />` when `NEXT_PUBLIC_GTM_ID` is non-empty | `gtmId` (note: rendered after `</body>` inside `<html>`) | `REQUIRES LIVE TESTING` | `src/app/layout.tsx` L24, L40 |
| **PageView / `page_view`** | Yes (DataLayer) | `PageTracker` `useEffect` on `pathname + searchParams` change | `event: "page_view"`, `page_path`, `page_location`, `page_title` | `REQUIRES LIVE TESTING` / `REQUIRES EXTERNAL DASHBOARD VERIFICATION` | `src/components/analytics/PageTracker.tsx` L7–26; `src/app/layout.tsx` L29–31 |
| **ViewContent / `view_item`** | Partial (DataLayer) | `ProductViewTracker` mounts once inside `ProductHero` | `currency: "INR"`, `value`, `items: [{ item_id, item_name, item_category, item_variant, price, quantity: 1 }]` (no Meta `content_ids`/`content_type`) | `PARTIALLY IMPLEMENTED` | `src/components/analytics/EcommerceTrackers.tsx` L11–25; `src/components/product/ProductGallery/ProductHero.tsx` L99 |
| **ViewCategory / `view_item_list`** | Yes (DataLayer) | `ProductListTracker` mounts on ProductShelf, ProductGrid, ProductsPage, RelatedProducts | `item_list_id`, `item_list_name`, `items[]` (missing on `/hampers`) | `PARTIALLY IMPLEMENTED` | `src/components/analytics/EcommerceTrackers.tsx` L27–50; `ProductShelf.tsx` L47; `ProductGrid.tsx` L36; `src/app/products/page.tsx` L189; `RelatedProducts.tsx` L27 |
| **AddToCart / `add_to_cart`** | Partial (DataLayer) | `ProductInfo.add()` on PDP and `CartLineItem` `+` button (`ProductCardCartButton` is dead code) | PDP: `currency`, `value`, `items` (with `item_category`); Cart `+`: `currency`, `value`, `items` (missing `item_category`) | `PARTIALLY IMPLEMENTED` | `src/components/product/ProductInfo/ProductInfo.tsx` L141–150; `src/features/cart/components/CartLineItem.tsx` L37–45, L156; `ProductCardCartButton.tsx` L65–69 (dead) |
| **RemoveFromCart / `remove_from_cart`** | Yes (DataLayer) | `CartLineItem` trash/`-` buttons; `CartPage` "Clear cart" button | `currency: "INR"`, `value`, `items[]` (missing `item_category`) | `PARTIALLY IMPLEMENTED` | `src/features/cart/components/CartLineItem.tsx` L94, L139; `src/features/cart/components/CartPage.tsx` L57 |
| **AddToWishlist / `add_to_wishlist`** | Yes (DataLayer) | After `changeWishlist` API fulfillment in `ProductWishlistButton` or `WishlistSync` post-login | `currency: "INR"`, `value`, `items: [{ ..., quantity: 1 }]` | `REQUIRES LIVE TESTING` / `REQUIRES EXTERNAL DASHBOARD VERIFICATION` | `src/features/wishlist/ProductWishlistButton.tsx` L82–86; `src/features/wishlist/WishlistSync.tsx` L46–50 |
| **InitiateCheckout / `begin_checkout`** | Partial (DataLayer) | `CheckoutModal` `useEffect` when `open === true && items.length > 0` | `currency: "INR"`, `value` (subtotal only, excludes discount/shipping), `items[]` (missing `item_category`) | `PARTIALLY IMPLEMENTED` | `src/features/checkout/components/CheckoutModal.tsx` L280–288 |
| **AddPaymentInfo** | **No** | N/A (`paymentMethod` radio selection in `CheckoutModal` emits no event) | None | `NOT IMPLEMENTED` | Missing in `src/features/checkout/components/CheckoutModal.tsx` L555–583 |
| **Purchase / `purchase`** | Broken (DataLayer) | `CheckoutModal.submit()` right after `createOrder()`, **before** PhonePe redirect; missing on `PaymentStatusPage` | `transaction_id`, `value: grandTotal`, `currency: "INR"`, `shipping`, `items[]` (no `tax`, no `event_id` on non-purchase events, no customer match data) | `VERIFIED BROKEN` | `src/features/checkout/components/CheckoutModal.tsx` L410–426; `src/lib/analytics.ts` L154–167; missing in `PaymentStatusPage.tsx` L140–148 |
| **Search / `search`** | Partial (DataLayer) | `SearchTracker` on `/search?q=...` page render only | `event: "search"`, `search_term` (missing header suggestion clicks & `/products?search=...` filter searches) | `PARTIALLY IMPLEMENTED` | `src/components/analytics/EcommerceTrackers.tsx` L52–62; `src/app/search/page.tsx` L38 |
| **CompleteRegistration** | **No** | N/A (`AuthForm.handleVerifyOtp` / `AuthProvider.verifyOtp` emits no event) | None | `NOT IMPLEMENTED` | Missing in `src/features/auth/AuthForm.tsx` L190–210 & `AuthProvider.tsx` L114–140 |
| **Lead / Contact / Subscribe** | **No** | N/A (Newsletter form broken; WhatsApp/mailto/tel links emit no event) | None | `NOT IMPLEMENTED` | Missing in `Footer.tsx`, `corporate-gifts/page.tsx`, `contact/page.jsx` |
| **Custom Events** | **No** | None implemented (`customize_product`, `apply_coupon`, `share_product`, etc. absent) | None | `NOT IMPLEMENTED` | N/A |
| **Server-Side Meta CAPI** | **No** | None implemented in `client` | No `fbp`, `fbc`, `event_id`, IP, UA, or hashed PII (`em`/`ph`) transmission | `NOT IMPLEMENTED` | N/A |

### Detailed Meta Pixel & Tracking Findings

1. **Meta Pixel Initialization & Base Code (`PARTIALLY IMPLEMENTED` / `REQUIRES EXTERNAL DASHBOARD VERIFICATION`)**  
   - Code check: `Select-String` across `src/` and `public/` found **zero** occurrences of `fbq`, `fbevents.js`, or `NEXT_PUBLIC_META_PIXEL_ID`.  
   - `src/app/layout.tsx` lines 24 & 40 only initializes `<GoogleTagManager gtmId={gtmId} />`.  
   - Note on `next.config.ts` (lines 19–48): CSP explicitly whitelists `https://connect.facebook.net`, `https://www.facebook.com`, and `https://graph.facebook.com` in `connect-src` and `https://connect.facebook.net` in `script-src`, plus `img-src 'self' data: blob: http: https:`. Thus CSP will not block Meta Pixel if GTM loads it, **provided** `NEXT_PUBLIC_GTM_ID` is set to a valid GTM ID and GTM actually publishes the Meta Pixel tags.

2. **Purchase Event Firing Before Payment Confirmation (`VERIFIED BROKEN`)**  
   - Evidence (`src/features/checkout/components/CheckoutModal.tsx`, lines 410–426):
     ```ts
     const response = await orderService.createOrder(payload, submissionKey);
     triggerOrderEmails(response.order);
     if (response.accessToken)
       orderAccessTokenStorage.set(response.accessToken);
     trackPurchase(response.order);
     if (isOnlinePaymentMethod(values.paymentMethod)) {
       const recovery = createPhonePeRecovery(response);
       ...
       await startPhonePeHandoff(recovery);
       redirectStarted = true;
       return;
     }
     ```
   - For `upi` and `partial_cod`, `trackPurchase(response.order)` fires **before** the user completes payment on PhonePe and **immediately before** `window.location.href = tokenUrl` (`src/features/checkout/phonepe-checkout.ts` line 57) tears down the page.
   - `trackPurchase` (`src/lib/analytics.ts` lines 154–167) immediately writes `order.orderNumber` into `localStorage` (`hhk.analytics.purchases.v1`).
   - Meanwhile, `PaymentStatusPage.tsx` (lines 140–148) handles `response.state === "COMPLETED"` after PhonePe returns, clears the cart/recovery, and **never emits `purchase`**.
   - **Impact:** Failed, cancelled, or expired UPI/Partial-COD orders are falsely reported as conversions to GA4/Google Ads/Meta, while actual payment completion on `/payment/status` is untracked (and if `window.location.href` aborts the GTM network beacon in flight, even the premature event can be lost).

3. **Meta Catalog Compatibility & Parameter Mismatches (`PARTIALLY IMPLEMENTED`)**  
   - `src/lib/analytics.ts` sends GA4 Ecommerce schemas (`ecommerce.items[]` with `item_id`, `item_name`, `item_category`, `item_variant`, `price`, `quantity`).
   - Meta Pixel standard events require `content_ids` (array of strings), `content_type: "product"` (or `"product_group"`), `contents` (`[{ id, quantity, item_price }]`), `value` (number), and `currency: "INR"`. Unless GTM contains Custom JavaScript variables that map `ecommerce.items` -> `content_ids` & `contents`, Meta Pixel tags triggered from `dataLayer` will receive missing or malformed catalog IDs.
   - Additionally, `cartItemToAnalyticsItem` (`src/lib/analytics.ts` lines 61–72) and `orderItemToAnalyticsItem` (lines 74–84) omit `item_category` because `CartItem` and `OrderResponse.items[]` do not store category, and `item_id` mixes `variant.sku` with `product.productId` / `product._id` fallback (`productToAnalyticsItem` line 49 vs `cartItemToAnalyticsItem` line 66).

4. **Event Deduplication (`PARTIALLY IMPLEMENTED`)**  
   - Browser-side `purchase` deduplication uses `trackedPurchases` (`Set`) + `localStorage` (`hhk.analytics.purchases.v1`, max 50 IDs) keyed by `order.orderNumber` (`src/lib/analytics.ts` lines 29–30, 112–167).  
   - However, there is **no `event_id` generated or pushed** for `PageView`, `ViewContent`, `AddToCart`, `InitiateCheckout`, `AddPaymentInfo`, `Search`, `AddToWishlist`, `CompleteRegistration`, or `Lead`, and **no server-side CAPI** to deduplicate against.

---

## 4. Action Button Status

| Action / Button | Component & File Location | Click / Submit Handler | API / Store / Backend Action | Expected Behavior | Actual Implementation & Status | Tracking Event Triggered |
|---|---|---|---|---|---|---|
| **Add to Bag (Desktop PDP)** | `ProductInfo` — `src/components/product/ProductInfo/ProductInfo.tsx` L227–238 | `onClick={add}` (L77–160) | Validates variant & Spotify URL, saves to `localStorage`, dispatches `addItem` & `setActiveModal("cart")` | Add selected SKU + customization to bag, open Cart Drawer, track `add_to_cart` | `VERIFIED WORKING` (code inspection; always `quantity: 1`) | `add_to_cart` (`dataLayer` only, L141–150) |
| **Add to Bag (Mobile Sticky CTA)** | `StickyMobileCTA` — `src/components/product/StickyMobileCTA/StickyMobileCTA.tsx` L22–29 | `onClick={onAdd}` (`ProductInfo.add`) | Same as Desktop PDP Add to Bag | Sticky bottom bar adds item on mobile screens (`< sm`) | `VERIFIED WORKING` (code inspection) | `add_to_cart` via `ProductInfo.add` |
| **Quick Add to Cart (Product Card)** | `ProductCardCartButton` — `src/components/home/ProductShelf/ProductCardCartButton.tsx` L24–91 | `onClick={addToCart}` (L46–72) | Calls `createCartItem(product)` without variant | Add default variant or link to options | `VERIFIED BROKEN` — **Orphaned/dead component** (never imported in `ProductCard.tsx`), and `createCartItem(product)` without `selectedVariant` always returns `null` (`cart-item.ts` L57), disabling the button as "Unavailable" | `add_to_cart` (unreachable dead code, L65) |
| **Buy Now** | None | None | None | Direct express checkout skipping cart | `NOT IMPLEMENTED` | None |
| **Product Variant Selector** | `VariantSelector` — `src/components/product/VariantSelector/VariantSelector.tsx` L10–124 | `onClick={() => onSelect(match)}` (L87–89, L112) | Updates `selectedVariantSku` in `ProductHero` state & `localStorage` | Select valid SKU, update price, image, availability | `VERIFIED WORKING` (covered by `product-workflow-regression.cjs`) | **None** (`ProductViewTracker` does NOT re-fire on variant switch) |
| **PDP Quantity Selector** | None (`ProductInfo.tsx` L111) | None | Hardcodes `quantity: 1` | Allow choosing quantity before adding to bag | `NOT IMPLEMENTED` (only available post-add in Cart) | None |
| **Product Customization Inputs** | `CustomizationInputs` — `src/components/product/Customization/CustomizationInputs.tsx` L18–227 | `onChange`, `selectImage` (FileReader), `onReset` | Saves text/image dataURL/Spotify URL to `localStorage`; uploaded to Firebase Storage at checkout | Capture text, 1 image (<=20MB), or Spotify URL; Reset clears fields | `VERIFIED WORKING` (covered by `checkout-regression.cjs`) | None |
| **Product Gallery Thumbnails & Swipe** | `ProductGallery` — `src/components/product/ProductGallery/ProductGallery.tsx` L72–145 | `onClick={() => select(index)}`, `onKeyDown`, `onTouchStart`/`End` | Updates active image state | Switch product image via click, keyboard arrows, or touch swipe | `REQUIRES LIVE TESTING` | None |
| **Share Product Button** | `ShareButton` — `src/components/product/ShareButton/ShareButton.tsx` L40–97 | `onClick={share}` | Uses `navigator.share`, `navigator.clipboard.writeText`, or `execCommand("copy")` | Share or copy product URL + toast feedback | `REQUIRES LIVE TESTING` | None |
| **Wishlist Heart Button** | `ProductWishlistButton` — `src/features/wishlist/ProductWishlistButton.tsx` L24–126 | `onClick={toggle}` (L51–94) | Redirects guests to `/auth?returnTo=...` saving intent; authenticated calls `POST`/`DELETE /wishlist/:id` | Toggle saved status in backend wishlist; resume after login via `WishlistSync` | `VERIFIED WORKING` (12/12 tests pass in `wishlist-regression.cjs`) | `add_to_wishlist` on add (`dataLayer` only, L82 & `WishlistSync.tsx` L46) |
| **Cart Button (Header)** | `CartButton` — `src/components/layouts/CartButton/CartButton.tsx` L11–41 | `<Link href="/cart">` | Navigates to `/cart` page | Open shopping bag page with item count badge | `VERIFIED WORKING` | `page_view` via `PageTracker` |
| **Cart Quantity +/- & Remove** | `CartLineItem` — `src/features/cart/components/CartLineItem.tsx` L91–165 | `onClick` dispatches `incrementQuantity`, `decrementQuantity`, `removeItem` | Updates Redux cart state + `StoreProvider` syncs to `localStorage` | Increment (max 100), decrement (removes at 1), or delete line item | `VERIFIED WORKING` | `add_to_cart` / `remove_from_cart` (`dataLayer` only, L41) |
| **Clear Cart** | `CartPage` — `src/features/cart/components/CartPage.tsx` L54–63 | `onClick` dispatches `clearCart()` | Empties Redux cart + `localStorage` | Remove all items from bag | `VERIFIED WORKING` | `remove_from_cart` via `trackCartEvent` (L57) |
| **Checkout Button (Cart Drawer & Cart Page)** | `CartSummary` — `src/features/cart/components/CartSummary.tsx` L19, L51–74 | `onClick={checkout}` (`dispatch(setActiveModal("checkout"))`) | Opens `CheckoutModal` overlay | Open checkout modal | `VERIFIED WORKING` | `begin_checkout` inside `CheckoutModal` `useEffect` (L287) |
| **Apply / Remove Coupon** | `CheckoutModal` `Summary` — `src/features/checkout/components/CheckoutModal.tsx` L887–932 & `use-checkout-discount.ts` | `onClick={discount.apply}` / `discount.remove` | Calls `POST /orders/validate-discount`, stores quote in `sessionStorage` | Validate coupon against server SKUs/quantities and update total | `VERIFIED WORKING` (14/14 tests pass in `checkout-discount-regression.cjs`) | None |
| **Payment Method Radio (`cod`, `partial_cod`, `upi`)** | `CheckoutModal` — `src/features/checkout/components/CheckoutModal.tsx` L555–583, L762–786 | `register("paymentMethod")` (`react-hook-form`) | Updates form state (`onlinePayment` toggles CTA label: "Place Order" vs "Pay with UPI") | Select payment method | `VERIFIED WORKING` | **None** (`AddPaymentInfo` missing) |
| **Place Order / Pay with UPI (Checkout Submit)** | `CheckoutModal` — `src/features/checkout/components/CheckoutModal.tsx` L321–455, L971–987 | `onSubmit={submit}` | Uploads images to Firebase Storage -> `POST /orders` (`Idempotency-Key`) -> triggers `/api/send-order-email` -> if online, calls `POST /payments/phonepe/initiate` and redirects to `tokenUrl` | Create order; show success for COD or redirect to PhonePe for UPI/Partial COD | `PARTIALLY IMPLEMENTED` / `VERIFIED BROKEN` (Fires `trackPurchase` & confirmation email **before** PhonePe payment completes; exposes email secret) | `purchase` prematurely on order creation (L414) |
| **Retry Payment / Cancel (PhonePe Handoff Error)** | `CheckoutModal` `PhonePeHandoff` — `src/features/checkout/components/CheckoutModal.tsx` L608–655 | `retry={() => void retryPhonePe()}`, `cancel={close}` | Re-runs `initiatePhonePe`; `close` closes modal | Retry PhonePe handoff or dismiss | `PARTIALLY IMPLEMENTED` (`cancel` does not clear `phonePeRecovery` state in `CheckoutModal`, so reopening checkout shows handoff screen again) | None |
| **Check Again / Retry Payment (Payment Status Page)** | `PaymentStatusPage` — `src/features/payment/components/PaymentStatusPage.tsx` L278–328, L383–391, L464–471 | `startPolling`, `retryPayment` | Polls `GET /payments/phonepe/status/:orderNumber` or calls `POST /payments/phonepe/initiate` | Verify payment status or retry failed/expired PhonePe attempt | `VERIFIED WORKING` (10/10 in `payment-status-regression.cjs` & `payment-resilience-regression.cjs`) | **None** (`Purchase` missing on `COMPLETED`!) |
| **Header Search & Suggestions** | `Search` — `src/components/layouts/Search/Search.tsx` L68–239 | `submit`, `selectProduct`, `viewAll` | Queries `GET /products?search=...`; navigates to `/products/:slug` or `/search?q=...` | Show live suggestions or navigate to search results | `VERIFIED WORKING` (UI), `PARTIALLY IMPLEMENTED` (Tracking) | `search` fires only on `/search?q=...`, **not** on suggestion click |
| **Product Filters & Sort** | `ProductFilters` (`ProductFilters.tsx` L199–317), `SortSelect` (`SortSelect.tsx` L27–38) | `onSubmit={apply}`, `onClick={clear}`, `onChange` | Updates URL search params via `router.push` | Filter by keyword, category, rating, stock, price & sort | `VERIFIED WORKING` (covered by `category-regression.cjs`) | **None** (`search` not tracked on `/products?search=...`) |
| **Login / Verify OTP** | `AuthForm` — `src/features/auth/AuthForm.tsx` L152–215 | `handleSendOtp`, `handleVerifyOtp` | Invisible `RecaptchaVerifier`, Firebase `signInWithPhoneNumber`, `confirmation.confirm(otp)` | Authenticate user by Indian phone + OTP and redirect to `returnTo` | `REQUIRES LIVE TESTING` | **None** (`CompleteRegistration` / `login` missing) |
| **Logout Button** | `ProfileView` — `src/features/profile/ProfileView.tsx` L203–215 | `onClick` -> `logout()` | Firebase `signOut`, clears stored profile & Redux auth/wishlist | Sign out and redirect to `/` | `REQUIRES LIVE TESTING` | None |
| **Hamper Cards** | `HamperCard` — `src/components/hamper/HamperCard.tsx` L10–86 | **None** | Reads static `mockHampers` (`src/data/hampers.ts`) | View hamper details or add hamper to cart | `VERIFIED BROKEN` — Visually displays prices/discounts but has **no link, no click handler, no PDP, no Add to Cart** | None |
| **Newsletter Subscribe (Footer)** | `Footer` — `src/components/layouts/Footer/Footer.tsx` L158–179 | `<form action="/" method="get">` (**no `onSubmit`**) | None | Subscribe email to newsletter | `VERIFIED BROKEN` — Native GET form to `/` with unnamed input; discards email and reloads home | None |
| **Mobile Menu "Orders" Link** | `MobileMenu` — `src/components/layouts/MobileMenu/MobileMenu.tsx` L183–206 & `src/config/navigation.ts` L93 | `<Link href="/account/orders">` | Navigates to `/account/orders` | Open customer order history | `VERIFIED BROKEN` — `/account/orders` route does **not** exist in `src/app/` (404) | `page_view` (to 404) |
| **WhatsApp / Contact / Email CTAs** | `Footer.tsx` L19–22, L182–195; `corporate-gifts/page.tsx` L186, L418–451; `contact/page.jsx` L41–76; `careers/page.tsx` | `<a href="https://wa.me/...">`, `mailto:`, `tel:` | Opens external WhatsApp / email / phone app | Initiate contact or bulk quote | `VERIFIED WORKING` (links), `NOT IMPLEMENTED` (tracking) | **None** (`Lead` / `Contact` missing) |
| **Blog Like & Comment** | `BlogLikeButton.tsx` L18–31; `BlogComments.tsx` L52–86 | `handleLike`, `submit` | `POST /blogs/:slug/like`, `POST /blogs/:slug/comment` | Increment blog likes and post comment | `VERIFIED WORKING` (2/2 in `blog-regression.cjs`) | None |

---

## 5. Ecommerce Funnel Status

| Funnel Stage | User Action | Frontend Functionality | Backend / Storage Communication | Pixel / DataLayer Event & Parameters | Funnel Breaks & Gaps |
|---|---|---|---|---|---|
| **1. Landing Page (`/`)** | Visits storefront, browses Hero, Categories, Featured Products, New Arrivals | SSR + React Query (`useAppInitialization` prefetches health, categories, featured, new arrivals) | `GET /health`, `GET /categories`, `GET /products/featured`, `GET /products/new-arrivals` | `page_view` (`PageTracker`), `view_item_list` (`featured_products`, `new_arrivals`) | `VERIFIED WORKING` in DataLayer (`REQUIRES LIVE TESTING` & `REQUIRES EXTERNAL DASHBOARD VERIFICATION` for GTM/Meta). `OccasionCollections` is commented out (`src/app/page.tsx` L29). |
| **2. Product Discovery (`/products`, `/categories/:slug`, `/search`)** | Searches, filters, clicks category/product card | `Search` autocomplete, `ProductFilters`, `SortSelect`, `ProductCard` | `GET /products`, `GET /categories/:slug/products`, `GET /products/related/:id` | `view_item_list`, `search` (only on `/search?q=...`) | **Gap:** Clicking a header search dropdown product or filtering `/products?search=...` emits no `search` event. `ProductCardCartButton` is dead code. `/hampers` has non-interactive mock cards. |
| **3. Product View (`/products/[slug]`)** | Views product, selects variant, enters text/image/Spotify customization | `ProductHero` restores customization from `localStorage`, `VariantSelector` picks active SKU, `CustomizationInputs` reads file as DataURL | SSR `getProduct(slug)` + `RelatedProducts` | `page_view`, `view_item` (`ProductViewTracker`) + `view_item_list` (`related_products`) | **Bugs:** `ProductViewTracker` fires only once on mount (`tracked.current = true`), does not re-fire on variant selection, and may capture initial `firstVariant` before `localStorage` variant restoration completes. |
| **4. Add to Cart** | Clicks "Add to bag" (or "Added" sticky mobile CTA) | `ProductInfo.add()` validates variant & Spotify URL, saves to Redux + `localStorage` (`hhk-cart`), opens `CartDrawer` | Local persistence only (`hhk-cart` v3 in `localStorage`) — no backend cart API | `add_to_cart` (`currency: "INR"`, `value`, `items` with `item_id: variant.sku`, `item_variant: variant.sku`, `item_category`) | **Gaps:** No PDP quantity selector; no "Buy Now" button; Meta `content_ids`/`content_type` depends entirely on unverified GTM mapping. |
| **5. Cart (`/cart` & `CartDrawer`)** | Adjusts quantity (`+`/`-`), removes item, clears cart, clicks "Checkout" | `CartLineItem`, `CartPage`, `CartSummary` | Local Redux + `localStorage` sync | `add_to_cart` (`+`), `remove_from_cart` (`-`/trash/clear), `page_view` (`/cart`) | **Gap:** `cartItemToAnalyticsItem` omits `item_category`. |
| **6. Checkout (`CheckoutModal`)** | Opens modal, enters shipping/billing, applies discount, picks `cod` / `partial_cod` / `upi`, submits | `useForm` (Zod validation), `useCheckoutDiscount` (`POST /orders/validate-discount`), `prepareOrderItems` (validates catalog SKUs/prices + uploads images to Firebase Storage), `orderService.createOrder` (`POST /orders`) | `POST /orders/validate-discount`, Firebase Storage upload, `POST /orders` with `Idempotency-Key` + optional Firebase Bearer token + `X-Order-Access-Token` | `begin_checkout` on modal open; **`purchase` fires immediately after `POST /orders` (even for UPI/Partial COD!)** | **CRITICAL BREAKS:** 1) `AddPaymentInfo` not tracked; 2) `purchase` fires **before** online payment completes; 3) `triggerOrderEmails` fires **before** online payment completes and logs `NEXT_PUBLIC_EMAIL_TRIGGER_SECRET` to console; 4) Cancel on failed PhonePe handoff leaves `phonePeRecovery` state stuck in modal. |
| **7. Payment Gateway (PhonePe Redirect)** | Redirected via `window.location.href = tokenUrl` for `upi` / `partial_cod` | `createPhonePeRecovery` + `writePaymentRecovery` (`hhk.phonepe.payment.v1`) + `handoffPhonePePayment` | `POST /payments/phonepe/initiate` | None (external PhonePe page) | If user cancels or fails payment on PhonePe, a false `purchase` was already emitted in Step 6! |
| **8. Order / Payment Confirmation (`CheckoutSuccess` & `/payment/status`)** | COD: sees `CheckoutSuccess` inside modal. Online: returns to `/payment/status?orderNumber=...` | `PaymentStatusPage` polls `GET /payments/phonepe/status/:orderNumber`; clears cart, checkout draft, discount, and recovery on `COMPLETED` | `GET /payments/phonepe/status/:orderNumber` | `page_view` on `/payment/status`; **NO `purchase` event on `COMPLETED`!** | **CRITICAL BREAK:** Confirmed online payments (`COMPLETED`) do **not** trigger `trackPurchase`, nor can `PaymentStatusPage` access the order's `items`/`pricing` snapshot to emit a complete `Purchase` payload. |

---

## 6. Backend & Data Capture Status

> **Boundary Note:** Direct inspection of `../server` (NestJS backend) was blocked by sandbox permissions (`PermissionDenied`). The findings below reflect all data captured, sent, stored, or lost in the audited `client` codebase and its Next.js API route.

| Data Point | Captured / Processed in Client? | Where / How | Missing / Lost / Issues |
|---|---|---|---|
| **Product Info & IDs (`_id`, `productId`, `variantSku`)** | Yes | `Product`, `CartItem`, `OrderItemRequest` (`variantSku`, `quantity`, `customization`) | `CartItem` does not store `product.category`, so `add_to_cart`, `remove_from_cart`, and `begin_checkout` lose `item_category`. `OrderCreateRequest` sends `variantSku` only; server resolves product snapshot. |
| **Order ID (`orderNumber`)** | Yes | Returned in `OrderCreateResponse.order.orderNumber`; stored in `hhk.phonepe.payment.v1` and `hhk.analytics.purchases.v1` | `trackPurchase` uses `orderNumber` as `transaction_id`, not as a universal `event_id` across browser + CAPI. |
| **Order Values & Shipping** | Yes | `order.pricing.subtotal`, `discount`, `shippingFee`, `grandTotal` (integer INR rupees) | `tax` is not returned by backend API (`docs/analytics-setup.md` L63–64). `begin_checkout` uses cart subtotal only (ignores applied discount & shipping). |
| **Currency** | Yes | Hardcoded `ANALYTICS_CURRENCY = "INR"` and `order.pricing.currency` (`"INR"`) | `VERIFIED WORKING` for INR. |
| **Customer Name, Phone, Email** | Yes (checkout & profile) | `CheckoutModal` collects shipping/billing `fullName`, `phone` (`+E.164`), optional `email`; sent in `OrderCreateRequest`; `AuthForm` collects `fullName` + `+91` phone for Firebase Auth; `BlogComments` collects `name` + `number` | Never hashed or forwarded to Meta Pixel Advanced Matching (`em`, `ph`, `fn`, `ct`, `st`, `zp`, `country`) or Meta CAPI. Footer newsletter form **discards** entered email (`action="/" method="get"`). |
| **Cart Contents** | Yes (local only) | Redux + `localStorage` (`hhk-cart` v3) | Not persisted to backend for logged-in users (cart is browser-local only; abandoned cart recovery across devices is impossible). |
| **Payment & Order Status** | Yes | `OrderResponse.status`, `OrderResponse.payment.status`, `PaymentStatusResponse.state` (`CREATED`, `PENDING`, `COMPLETED`, `FAILED`, `EXPIRED`) | **Not coupled to conversion tracking** — `purchase` fires at order creation rather than payment confirmation for `upi`/`partial_cod`. |
| **Transaction ID (`merchantOrderId`)** | Partial | Stored in `PaymentRecoveryState.merchantOrderId` (`payment-recovery.storage.ts`) | Used for PhonePe polling, not passed to analytics/tracking. |
| **Event Timestamps** | Partial | `Date.now()` in `PaymentRecoveryState.timestamp`; `gtm.start` in GTM init; `OrderResponse.createdAt` | No `event_time` captured for analytics or CAPI. |
| **Browser & Server Event IDs (`event_id`)** | **No** | Only `transaction_id` on `purchase` | No `event_id` generated for `PageView`, `ViewContent`, `AddToCart`, `InitiateCheckout`, `AddPaymentInfo`, `Search`, `Lead`, `CompleteRegistration`. |
| **UTM Parameters & Click IDs (`utm_*`, `fbclid`, `gclid`, `_fbp`, `_fbc`)** | **No** | `src/lib/seo.ts` L287 only ignores `utm_*` for SEO canonical URLs | **Completely lost.** Not captured on landing, not persisted in cookies/storage, and not sent in `OrderCreateRequest` or analytics events. |
| **Event Persistence / Audit Log** | Partial | `localStorage` key `hhk.analytics.purchases.v1` stores last 50 `orderNumber` strings | No backend event log or CAPI retry queue observable in `client`. |
| **Privacy & Consent Handling** | **No** | Static policy page `src/app/policies/privacy/page.jsx` mentions cookies & advertising; `js-cookie` (`browser-cookies.ts`) is unused | **No consent banner, opt-out mechanism, or Google Consent Mode v2 / `fbq('consent')` gating.** |

---

## 7. API & Third-Party Integrations

| Integration | Configuration / Files | Status | Technical Notes |
|---|---|---|---|
| **NestJS Backend API** | `NEXT_PUBLIC_API_URL` (`src/config/env.ts` L9–17), `src/services/api/api.ts`, `endpoints.ts` | `REQUIRES LIVE TESTING` / `REQUIRES SERVER CODEBASE ACCESS` | Axios attaches Firebase Bearer token (`attachAccessToken`) and `withCredentials: true`. `handleUnauthorized()` at `api.ts` L12–14 is an empty placeholder (only wishlist hooks explicitly handle 401 logout/redirect). |
| **Google Tag Manager (GTM)** | `NEXT_PUBLIC_GTM_ID` (set in `.env`), `<GoogleTagManager>` in `src/app/layout.tsx` L40, `src/lib/gtm.ts` | `REQUIRES LIVE TESTING` / `REQUIRES EXTERNAL DASHBOARD VERIFICATION` | Loaded once in `RootLayout`. Actual container tags/triggers/variables cannot be audited from code. |
| **Meta Pixel (`fbevents.js`)** | `NEXT_PUBLIC_META_PIXEL_ID` (set in `.env`, **unread by code**); CSP allows `facebook.net`/`facebook.com` in `next.config.ts` | `REQUIRES EXTERNAL DASHBOARD VERIFICATION` / `PARTIALLY IMPLEMENTED` | Zero direct code integration. Relies 100% on GTM workspace setup; `docs/analytics-setup.md` only documents Base, `PageView`, and `Purchase` (and `Purchase` fires prematurely in app code). |
| **Meta Conversions API (CAPI)** | None | `NOT IMPLEMENTED` | No Next.js API route or client payload support (`event_id`, `_fbp`, `_fbc`) exists. |
| **Google Analytics 4 (GA4)** | `NEXT_PUBLIC_GA4_ID` (set in `.env`, **unread by code**) | `REQUIRES EXTERNAL DASHBOARD VERIFICATION` | Relies on GTM container consuming `window.dataLayer` GA4 schema events. |
| **Google Ads Conversion** | `NEXT_PUBLIC_GOOGLE_ADS_ID` (set in `.env`, **unread by code**) | `REQUIRES EXTERNAL DASHBOARD VERIFICATION` | Relies on GTM container listening to `purchase` custom event; impacted by premature `purchase` firing on UPI orders. |
| **Firebase Auth (Phone OTP)** | `NEXT_PUBLIC_FIREBASE_*` (all 6 keys set in `.env`), `src/lib/firebase/client.ts`, `auth.ts`, `AuthForm.tsx`, `AuthProvider.tsx` | `REQUIRES LIVE TESTING` | Uses invisible `RecaptchaVerifier` + `signInWithPhoneNumber`. Note: `AuthForm.tsx` L171–174 logs `authDomain` & `projectId` to console. |
| **Firebase Storage (Custom Images)** | `src/lib/firebase/storage.ts`, `src/features/checkout/checkout-customization.ts` | `REQUIRES LIVE TESTING` | Uploads customization DataURL images to `custom_images/<tempOrderId>/<itemId>.<ext>` with 90s timeout. |
| **PhonePe Payment Gateway** | `ENDPOINTS.PHONEPE_INITIATE`, `ENDPOINTS.PHONEPE_STATUS`, `PaymentStatusPage.tsx`, `phonepe-checkout.ts` | `REQUIRES LIVE TESTING` / `VERIFIED WORKING` (unit/regression tests) | Flow is resilient on status polling (`payment-status-regression.cjs` 10/10, `payment-resilience-regression.cjs` 10/10, `phonepe-checkout-regression.cjs` 6/6), **except** conversion tracking & order email trigger happen before payment! |
| **Order Confirmation Email (`/api/send-order-email`)** | `src/app/api/send-order-email/route.ts`, `src/lib/email/transporter.ts`, `CheckoutModal.tsx` L179–198 | `VERIFIED BROKEN` (Security & Timing) | Uses `NEXT_PUBLIC_` env vars for SMTP & secret; client logs secret to console and triggers email before UPI payment completes. |

---

## 8. Broken Components

1. **Premature `Purchase` Tracking & Missing Confirmation Tracking** — `VERIFIED BROKEN`  
   - **Files:** `src/features/checkout/components/CheckoutModal.tsx` (lines 410–426) & `src/features/payment/components/PaymentStatusPage.tsx` (lines 140–148)  
   - **Explanation:** `trackPurchase(response.order)` runs unconditionally right after `orderService.createOrder(...)` succeeds, before `if (isOnlinePaymentMethod(values.paymentMethod))` redirects to PhonePe. Failed/abandoned UPI & Partial COD orders fire `purchase` and poison `hhk.analytics.purchases.v1` in `localStorage`. On `/payment/status`, when `response.state === "COMPLETED"`, no `purchase` event is fired.

2. **Client-Side Order Email Trigger & Secret Exposure** — `VERIFIED BROKEN`  
   - **Files:** `src/features/checkout/components/CheckoutModal.tsx` (lines 179–198, 411) & `src/lib/email/transporter.ts` (lines 28–64)  
   - **Explanation:** `triggerOrderEmails` runs in a `"use client"` component, reads `process.env.NEXT_PUBLIC_EMAIL_TRIGGER_SECRET`, prints it with `console.log(secret)` (line 181), sends it from the browser in `x-email-secret`, and sends confirmation emails even before PhonePe payment succeeds.

3. **Footer Newsletter Subscription Form** — `VERIFIED BROKEN`  
   - **File:** `src/components/layouts/Footer/Footer.tsx` (lines 158–179)  
   - **Explanation:** `<form action="/" method="get">` has no `onSubmit` handler, no `name` attribute on `<input type="email">`, no backend API endpoint, and no analytics event. Submitting simply triggers a browser GET navigation to `/` and discards the email.

4. **Mobile Menu "Orders" Navigation Link (404 Route)** — `VERIFIED BROKEN`  
   - **Files:** `src/config/navigation.ts` (line 93) & `src/components/layouts/MobileMenu/MobileMenu.tsx` (lines 183–206)  
   - **Explanation:** `accountNavigationItems` points "Orders" to `/account/orders`, but no `src/app/account/orders/page.tsx` route exists (customer order history lives at `/profile#order-history`, as linked by `Footer.tsx` line 110).

5. **Product Card Quick-Add Button (`ProductCardCartButton`)** — `VERIFIED BROKEN`  
   - **Files:** `src/components/home/ProductShelf/ProductCardCartButton.tsx` (lines 24–91) & `src/features/cart/store/cart-item.ts` (lines 28–63)  
   - **Explanation:** Component is never imported or rendered in `ProductCard.tsx`. Additionally, line 27 calls `createCartItem(product)` without passing a `selectedVariant`, and `createCartItem` explicitly rejects calls without `selectedVariant` (line 57: `if (!selectedVariant) return null;`), making the `<button disabled={!cartItem}>` permanently disabled whenever rendered without variants.

6. **Non-Interactive Gift Hamper Cards** — `VERIFIED BROKEN`  
   - **Files:** `src/app/hampers/page.tsx` (lines 11–48), `src/components/hamper/HamperCard.tsx` (lines 10–86), `src/data/hampers.ts`  
   - **Explanation:** Displays hamper products with prices and discount badges using static mock data, with no link, no detail route, no Add-to-Cart button, and no `ProductListTracker`.

7. **Cross-Repo Regression Tests Failing in Client Workspace** — `VERIFIED BROKEN`  
   - **Files:** `tests/product-workflow-regression.cjs` (lines 708, 785) & `tests/order-sku-workflow.cjs` (line 8)  
   - **Explanation:** `product-workflow-regression.cjs` fails 2/34 tests (`Cannot resolve ../server/src/modules/orders/mappers/order.mapper` and `order-pricing.util`), and `order-sku-workflow.cjs` crashes on startup (`Cannot find module '...\server\node_modules\reflect-metadata'`) because these tests directly import files from `../server`.

8. **`PhonePeHandoff` Cancel State Persistence in `CheckoutModal`** — `VERIFIED BROKEN`  
   - **File:** `src/features/checkout/components/CheckoutModal.tsx` (lines 237–241, 500–506, 608–655)  
   - **Explanation:** Clicking "Cancel" when PhonePe initiation fails calls `close()`, which clears `result` (`if (result) setResult(null)`) but does **not** clear `phonePeRecovery`, trapping the modal on the `PhonePeHandoff` error screen if reopened during the same session.

---

## 9. Missing Implementations

1. **Direct or Verified Meta Pixel Standard Event Mapping (`ViewContent`, `AddToCart`, `InitiateCheckout`, `AddPaymentInfo`, `Search`, `AddToWishlist`, `CompleteRegistration`, `Lead`, `Purchase`)** — `NOT IMPLEMENTED` / `REQUIRES EXTERNAL DASHBOARD VERIFICATION`  
   - `docs/analytics-setup.md` documents GTM Meta tags only for Base init, `PageView`, and `Purchase`. No Meta-specific payload attributes (`content_ids`, `content_type`, `contents`, `num_items`, `search_string`) are emitted by `src/lib/analytics.ts`.
2. **Meta Conversions API (CAPI) & Browser/Server Deduplication (`event_id`, `_fbp`, `_fbc`)** — `NOT IMPLEMENTED`  
   - No server-side CAPI endpoint, webhook-triggered `Purchase` CAPI event, or shared `event_id` generation exists.
3. **`AddPaymentInfo` Event** — `NOT IMPLEMENTED`  
   - Selecting `cod`, `partial_cod`, or `upi` in `CheckoutModal.tsx` triggers no tracking event.
4. **`CompleteRegistration` / `login` Event** — `NOT IMPLEMENTED`  
   - `AuthForm.tsx` / `AuthProvider.tsx` emits no event on successful OTP verification or new user registration.
5. **`Lead` / `Contact` / `Subscribe` Events** — `NOT IMPLEMENTED`  
   - No tracking on WhatsApp clicks (`corporate-gifts`, `Footer`), `mailto:`/`tel:` links (`contact`, `Footer`, `careers`), or newsletter signup.
6. **UTM & Ad Click ID Attribution Capture (`utm_*`, `fbclid`, `gclid`)** — `NOT IMPLEMENTED`  
   - Landing query parameters and `_fbp`/`_fbc` cookies are not captured, persisted, or attached to orders.
7. **Cookie / Tracking Consent Banner & Consent Mode (`gtag('consent')` / `fbq('consent')`)** — `NOT IMPLEMENTED`  
   - `src/lib/browser-cookies.ts` (`js-cookie`) is unused; no user consent UI or script gating exists.
8. **"Buy Now" Express Checkout Button & PDP Quantity Selector** — `NOT IMPLEMENTED`  
   - `ProductInfo.tsx` only offers "Add to bag" with hardcoded `quantity: 1`.
9. **Global 401 Auth Session Cleanup** — `NOT IMPLEMENTED`  
   - `src/services/api/api.ts` (lines 11–14) `handleUnauthorized()` is an empty stub.

---

## 10. Duplicate & Incorrect Implementations

1. **Duplicate `view_item_list` / Stale Variant `view_item` Edge Cases** — `PARTIALLY IMPLEMENTED`  
   - `ProductHero.tsx` (lines 51–65, 99) renders `<ProductViewTracker item={productToAnalyticsItem(product, { variant })} />` before the `useEffect` that restores `stored.selectedVariantSku` from `localStorage`. Because `ProductViewTracker` locks `tracked.current = true` on mount (`EcommerceTrackers.tsx` lines 12–22), it fires `view_item` once with the initial default variant and **never updates** when `localStorage` restores a different variant or when the user clicks `VariantSelector`.
2. **Inconsistent `AnalyticsItem` Payloads Across Funnel Stages** — `PARTIALLY IMPLEMENTED`  
   - `productToAnalyticsItem` (`src/lib/analytics.ts` L48–58) includes `item_category` and falls back to `product.productId || product._id` for `item_id`.  
   - `cartItemToAnalyticsItem` (`src/lib/analytics.ts` L61–72) omits `item_category` and falls back to `item.productId` (`_id`).  
   - `orderItemToAnalyticsItem` (`src/lib/analytics.ts` L74–84) omits `item_category` and uses `item.variantSnapshot.sku`.  
   - `ProductInfo.tsx` L143 passes `value: price` for `add_to_cart`, while `CartLineItem.tsx` L43 passes `value: price * quantity`.
3. **`Search` Tracking Split / Incomplete Coverage** — `PARTIALLY IMPLEMENTED`  
   - `SearchTracker` only runs on `/search?q=...` (`src/app/search/page.tsx` L38). Clicking a suggestion inside `Search.tsx` goes straight to `/products/[slug]`, bypassing `/search` and emitting **no `search` event**. Filtering via `search` input on `/products?search=...` (`ProductFilters.tsx`) also emits **no `search` event**.
4. **GTM Placement Outside `<body>` in `RootLayout`** — `REQUIRES LIVE TESTING`  
   - `src/app/layout.tsx` (lines 38–41) places `{gtmId ? <GoogleTagManager gtmId={gtmId} /> : null}` after `</body>` inside `<html>`. While `@next/third-parties/google` renders `next/script` components (which Next.js injects via script loader), placing JSX outside `<body>` is non-standard compared to placing it inside `<body>`.
5. **Unused / Dead Analytics & Tracking Code/Env Vars** — `PARTIALLY IMPLEMENTED`  
   - `NEXT_PUBLIC_GA4_ID`, `NEXT_PUBLIC_GOOGLE_ADS_ID`, `NEXT_PUBLIC_META_PIXEL_ID`, `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` are set in `.env` but unused in `src/`.  
   - `src/components/home/ProductShelf/ProductCardCartButton.tsx` is dead code.  
   - `src/lib/browser-cookies.ts` (`js-cookie`) is dead code.  
   - `src/components/home/Hero/Hero.tsx` line 4 has unused `categoryHref` import (flagged by ESLint).

---

## 11. Security & Privacy Issues

> **Note:** All secrets in `.env` were checked for presence/status only; **no secret values are disclosed in this report.**

1. **`P0` — SMTP & Email Trigger Secret Exposed via `NEXT_PUBLIC_` and Browser `console.log`** — `VERIFIED BROKEN`  
   - **Files:** `.env`, `src/lib/email/transporter.ts` (lines 28–64), `src/features/checkout/components/CheckoutModal.tsx` (lines 179–198).  
   - **Details:** `NEXT_PUBLIC_EMAIL_TRIGGER_SECRET`, `NEXT_PUBLIC_SMTP_HOST`, `NEXT_PUBLIC_SMTP_PORT`, `NEXT_PUBLIC_SMTP_USER`, `NEXT_PUBLIC_SMTP_PASS`, and `NEXT_PUBLIC_ADMIN_ACCOUNT` use the `NEXT_PUBLIC_` prefix. `CheckoutModal.tsx` (a client component) embeds `NEXT_PUBLIC_EMAIL_TRIGGER_SECRET` in client JS, logs it with `console.log(secret)` at line 181, and sends it in `"x-email-secret"` from the browser. Any user can extract the secret from browser DevTools/JS bundle and send arbitrary order-email payloads via `POST /api/send-order-email`.
2. **`P1` — Order Confirmation PII Logged to Server Logs** — `VERIFIED BROKEN` (Privacy Risk)  
   - **File:** `src/app/api/send-order-email/route.ts` (lines 224–237).  
   - **Details:** Logs `customerName`, `customerEmail`, `orderNumber`, and `order.items[0]` (which may include custom message / uploaded image URL / Spotify link) to `stdout`.
3. **`P1` — Missing Tracking Consent Mechanism Before Setting Marketing Tags/Cookies** — `NOT IMPLEMENTED`  
   - **Files:** `src/app/policies/privacy/page.jsx` (lines 117–128), `src/app/layout.tsx` (line 40).  
   - **Details:** Privacy policy states cookies and advertising partners are used, yet GTM initializes unconditionally on page load with no Consent Mode defaults or opt-in/opt-out controls.
4. **`P2` — Production Debug Logging of Firebase Config** — `VERIFIED BROKEN`  
   - **File:** `src/features/auth/AuthForm.tsx` (lines 171–174).  
   - **Details:** Logs `{ authDomain, projectId }` unconditionally on OTP send.
5. **`P2` — Guest `orderAccessToken` Stored in `localStorage`** — `PARTIALLY IMPLEMENTED`  
   - **Files:** `src/services/order/order-access-token.storage.ts`, `src/features/payment/store/payment-recovery.storage.ts`.  
   - **Details:** Persisting `guestToken` in `localStorage` makes it accessible to any XSS script (mitigated partially by CSP `script-src` without wildcards, though `'unsafe-inline'` is permitted in `next.config.ts` line 38).

---

## 12. Prioritized Fix Roadmap

### P0 — Critical (Blocks Core Conversion Accuracy, Security, or Core Actions)

| Issue ID | Description | Severity | Affected Files | Root Cause | Recommended Solution | Dependencies | Expected Outcome |
|---|---|---|---|---|---|---|---|
| **P0-1** | **`Purchase` fires before PhonePe payment completes & fails to fire on `/payment/status`** | P0 | `src/features/checkout/components/CheckoutModal.tsx` (L414), `src/features/payment/components/PaymentStatusPage.tsx` (L140–148), `src/lib/analytics.ts` (L154–167) | `trackPurchase(response.order)` executes immediately after `POST /orders` for all payment methods instead of gating on payment confirmation | Only call `trackPurchase` in `CheckoutModal` for `cod`. For `upi`/`partial_cod`, persist minimal sanitized order analytics metadata in `PaymentRecoveryState` (or fetch confirmed order on `/payment/status`) and call `trackPurchase` only when `PaymentStatusPage` receives `state === "COMPLETED"` | PhonePe recovery storage / backend order fetch | Zero false conversions from abandoned/failed UPI payments; 100% accurate conversion capture on confirmed PhonePe returns |
| **P0-2** | **Exposed `NEXT_PUBLIC_EMAIL_TRIGGER_SECRET` & `NEXT_PUBLIC_SMTP_*` credentials + browser `console.log(secret)`** | P0 | `.env`, `src/lib/email/transporter.ts` (L28–64), `src/features/checkout/components/CheckoutModal.tsx` (L179–198, L411) | Server-only SMTP credentials and API trigger secret were prefixed with `NEXT_PUBLIC_` and invoked directly from the client bundle | Rename all SMTP/secret env vars to remove `NEXT_PUBLIC_`; remove `triggerOrderEmails` from `CheckoutModal.tsx` and trigger order confirmation emails strictly from the NestJS backend (after COD creation or PhonePe webhook `COMPLETED` confirmation) | Backend webhook/order service (`../server`) | Credentials removed from client bundle & browser console; emails sent only for actually confirmed orders |
| **P0-3** | **Meta Pixel initialization & standard ecommerce events unverified / undocumented in GTM** | P0 | `src/app/layout.tsx`, `src/lib/analytics.ts`, `docs/analytics-setup.md` | App delegates 100% of Meta Pixel firing to external GTM container, while `docs/analytics-setup.md` only documents Base, `PageView`, and `Purchase` and `dataLayer` lacks Meta `content_ids`/`content_type` | Audit and publish complete GTM tags/variables/triggers for Meta Pixel (`577290228444948`) OR add a dedicated Meta Pixel + `dataLayer` event mapper with `eventID` deduplication | Access to GTM container (`NEXT_PUBLIC_GTM_ID`) & Meta Events Manager | All Meta Pixel standard events (`PageView`, `ViewContent`, `AddToCart`, `InitiateCheckout`, `AddPaymentInfo`, `Purchase`, `Search`, `AddToWishlist`, `CompleteRegistration`, `Lead`) fire accurately |

### P1 — High (Major Tracking, Business Functionality, or Attribution Gaps)

| Issue ID | Description | Severity | Affected Files | Root Cause | Recommended Solution | Dependencies | Expected Outcome |
|---|---|---|---|---|---|---|---|
| **P1-1** | **Server-Side Meta Conversions API (CAPI) & `event_id` deduplication missing** | P1 | `src/lib/analytics.ts`, Next.js API route or `../server` webhook | No server-side Meta Graph API integration, no shared `event_id`, and no `_fbp`/`_fbc` cookie forwarding | Generate deterministic/UUID `event_id` per event on browser (`fbq(..., { eventID })`), forward `_fbp`, `_fbc`, `fbclid`, `utm_*`, and `event_id` to backend, and send `Purchase` (plus key funnel events) via Meta CAPI from server with hashed PII (`em`, `ph`) | Meta System User Access Token, `../server` order & payment webhooks | Ad-blocker resilient server-side conversion tracking with browser/server deduplication |
| **P1-2** | **Footer Newsletter form is non-functional (`action="/" method="get"`)** | P1 | `src/components/layouts/Footer/Footer.tsx` (L158–179) | Static HTML form without `onSubmit`, field `name`, backend API call, or tracking | Convert to a controlled client form component, connect to backend newsletter/subscribe endpoint, show toast feedback, and emit `Lead` / `Subscribe` event | Backend newsletter API | Functional email capture and `Lead` tracking |
| **P1-3** | **Mobile menu "Orders" link points to non-existent `/account/orders` (404)** | P1 | `src/config/navigation.ts` (L93), `src/components/layouts/MobileMenu/MobileMenu.tsx` (L183–206) | Route mismatch (`/profile` holds `OrderHistory`, not `/account/orders`) | Change `href` in `accountNavigationItems` to `/profile#order-history` (or create `/account/orders` redirect) | None | Mobile users can navigate to their orders without hitting 404 |
| **P1-4** | **Missing `AddPaymentInfo`, `CompleteRegistration`, and `Lead` events** | P1 | `CheckoutModal.tsx` (L555–583), `AuthForm.tsx` (L190–210), `corporate-gifts/page.tsx`, `contact/page.jsx`, `Footer.tsx` | Events were never added to `src/lib/analytics.ts` or component handlers | Add `add_payment_info` on payment method selection/checkout step, `sign_up`/`CompleteRegistration` on OTP verify, and `generate_lead`/`Lead` on WhatsApp/contact/newsletter actions | GTM tag mapping | Complete upper- and mid-funnel optimization signals |
| **P1-5** | **UTM parameters, `fbclid`, `gclid`, `_fbp`, `_fbc` not captured or persisted** | P1 | `src/app/layout.tsx` / `PageTracker.tsx`, `OrderCreateRequest` | No landing parameter parser or cookie/sessionStorage attribution store | Capture `utm_*`, `fbclid`, `gclid`, `referrer` on first landing into first-party cookie/storage and attach attribution metadata to `POST /orders` | Backend `OrderCreateRequest` support | Accurate marketing channel attribution per order |

### P2 — Medium (Incomplete Implementations & Reliability Issues)

| Issue ID | Description | Severity | Affected Files | Root Cause | Recommended Solution | Dependencies | Expected Outcome |
|---|---|---|---|---|---|---|---|
| **P2-1** | **Non-interactive Gift Hamper cards & missing tracking on `/hampers`** | P2 | `src/app/hampers/page.tsx`, `src/components/hamper/HamperCard.tsx`, `src/data/hampers.ts` | Hampers use static mock data with no PDP, link, or Add-to-Cart action | Connect hampers to real backend catalog products (or build hamper detail/cart flow) and add `ProductListTracker` | Backend hamper catalog | Customers can inspect and purchase hampers with full tracking |
| **P2-2** | **Orphaned & broken `ProductCardCartButton`** | P2 | `src/components/home/ProductShelf/ProductCardCartButton.tsx`, `src/components/home/ProductShelf/ProductCard.tsx`, `src/features/cart/store/cart-item.ts` | `ProductCardCartButton` is unimported and calls `createCartItem(product)` without `selectedVariant` | Either remove dead component or wire `getDefaultCartVariant(product)` properly if quick-add is desired on single-variant/non-customizable products | Product team decision | No dead code; working quick-add where appropriate |
| **P2-3** | **`Search` event misses header suggestion clicks and `/products?search=` filter queries** | P2 | `src/components/layouts/Search/Search.tsx` (L75–87), `src/app/products/page.tsx` | `SearchTracker` only mounts on `/search?q=...` | Emit `search` event when selecting a search suggestion or applying a search filter on `/products` | None | Complete search intent capture |
| **P2-4** | **`ProductViewTracker` ignores variant changes & `localStorage` variant restoration** | P2 | `src/components/product/ProductGallery/ProductHero.tsx` (L51–65, L99), `src/components/analytics/EcommerceTrackers.tsx` (L11–25) | `tracked.current = true` suppresses updates; fires before `restored === true` | Wait until `restored === true` before firing initial `view_item`, and consider tracking variant changes cleanly without inflating page views | None | Accurate SKU/price in `ViewContent` |
| **P2-5** | **Consent banner & Consent Mode v2 missing** | P2 | `src/app/layout.tsx`, `src/lib/browser-cookies.ts`, `src/app/policies/privacy/page.jsx` | GTM loads unconditionally with no consent state | Implement a consent manager / Consent Mode v2 integrated with GTM & Meta `fbq('consent')` | Legal/compliance requirements | Privacy-compliant tracking initialization |
| **P2-6** | **Missing `item_category` in `cartItemToAnalyticsItem` & `orderItemToAnalyticsItem`** | P2 | `src/types/cart.ts`, `src/lib/analytics.ts` (L61–84) | `CartItem.product` snapshot omits `category` | Include optional `category` in `CartItem.product` when adding to bag and pass to `analytics.ts` | None | Consistent `item_category` across `view_item`, `add_to_cart`, `begin_checkout`, and `purchase` |
| **P2-7** | **`CheckoutModal` does not reset `phonePeRecovery` on `Cancel`** | P2 | `src/features/checkout/components/CheckoutModal.tsx` (L237–241, L500–506) | `close()` resets `result` but not `phonePeRecovery` | Clear `phonePeRecovery` on explicit Cancel (while keeping `localStorage` recovery for `/payment/status` or retry if desired) | None | Users who cancel failed UPI handoff can edit checkout details or switch to COD |

### P3 — Low (Optimizations, UX Enhancements & Code Hygiene)

| Issue ID | Description | Severity | Affected Files | Root Cause | Recommended Solution | Dependencies | Expected Outcome |
|---|---|---|---|---|---|---|---|
| **P3-1** | **No "Buy Now" button or PDP quantity selector** | P3 | `src/components/product/ProductInfo/ProductInfo.tsx` | PDP hardcodes `quantity: 1` and only opens Cart Drawer | Add optional quantity stepper and "Buy Now" button (adds item and opens `CheckoutModal` directly) | UX approval | Faster single-item checkout conversion path |
| **P3-2** | **Debug `console.log` statements & unused imports/files** | P3 | `AuthForm.tsx` (L171–174), `Hero.tsx` (L4), `src/lib/browser-cookies.ts`, `src/services/api/api.ts` (L12) | Leftover dev logs and scaffolding stubs | Remove `console.log` in `AuthForm.tsx`, clean unused `categoryHref` import in `Hero.tsx`, wire `handleUnauthorized` or remove stub | None | Cleaner logs and zero ESLint warnings |
| **P3-3** | **`<GoogleTagManager>` placed outside `<body>` in `layout.tsx`** | P3 | `src/app/layout.tsx` (L39–41) | Rendered as sibling after `</body>` | Move `<GoogleTagManager>` inside `<body>` (or verify against Next.js third-parties spec) and run `tests/analytics-browser.mjs` | Live test run | Standards-compliant DOM structure |
| **P3-4** | **Cross-repo regression tests fail when `../server` is absent/inaccessible** | P3 | `tests/product-workflow-regression.cjs`, `tests/order-sku-workflow.cjs` | Tests import backend NestJS TypeScript modules directly via relative `../server` paths | Decouple client contract tests using shared JSON fixtures/schemas so client CI runs independently | None | 100% self-contained client test suite |

---

## 13. Recommended Implementation Architecture

To achieve 100% reliable ecommerce tracking across **Meta Pixel + Meta CAPI + GA4 + Google Ads** without duplicating events or misreporting abandoned UPI orders:

1. **Unified Event Contract & `event_id` Generation (`src/lib/analytics.ts`)**  
   - Generate a unique `event_id` (UUID v4) for every trackable user action (`PageView`, `ViewContent`, `AddToCart`, `InitiateCheckout`, `AddPaymentInfo`, `Search`, `AddToWishlist`, `CompleteRegistration`, `Lead`).  
   - For `Purchase`, use a deterministic `event_id` tied to the order (e.g., `purchase_${order.orderNumber}` or `order.orderNumber`), persisted locally to block duplicate browser emissions.  
   - Always include **both** GA4 fields (`items`, `currency`, `value`, `transaction_id`) **and** Meta-ready fields (`content_ids`, `content_type: "product"`, `contents`, `num_items`, `event_id`) in the `dataLayer` push so GTM tags do not break on missing array transformations.

2. **Authoritative `Purchase` Firing Lifecycle**  
   - **COD orders:** Fire `trackPurchase(order)` in `CheckoutModal` only when `paymentMethod === "cod"` and `POST /orders` returns success.  
   - **Online (`upi` / `partial_cod`) orders:** Do **not** fire `trackPurchase` before PhonePe redirect. Instead:  
     - Store a safe order analytics snapshot (`orderNumber`, `grandTotal`, `shippingFee`, `currency`, `items`) in `PaymentRecoveryState` (or fetch the confirmed order on `/payment/status` using `orderAccessToken`), and fire `trackPurchase` in `PaymentStatusPage.tsx` **only when `response.state === "COMPLETED"`**.  
     - On the backend (`../server`), trigger **Meta CAPI `Purchase`** and **Order Confirmation Emails** inside the PhonePe webhook / status verification handler when payment transitions to `COMPLETED`/`paid` (and immediately on `cod` order creation), using the same `event_id` (`orderNumber`) so Meta automatically deduplicates the browser Pixel `Purchase` and server CAPI `Purchase`.

3. **Attribution & Match Quality (Consent-Aware)**  
   - On initial landing, capture `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`, `fbclid`, and `gclid` into first-party storage/cookies and construct `_fbc` if `fbclid` is present and `_fbc` cookie is missing.  
   - Gate marketing tags (`GTM` / `Meta Pixel`) behind Consent Mode v2 (`gtag('consent', 'default', ...)`).  
   - When sending CAPI events from the server, read `_fbp`, `_fbc`, client IP, User-Agent, and SHA-256-hashed customer `email`/`phone`/`name`/`city`/`state`/`postalCode`/`country` from the confirmed order record.

4. **Security Hardening for Email & Secrets**  
   - Remove `NEXT_PUBLIC_` from all SMTP and email trigger secrets immediately, rotate the exposed secret/SMTP password, and move email sending exclusively to the backend order/payment confirmation pipeline.

---

## 14. Final Completion Checklist

### Verification Results Observed During This Audit
- [x] `npm run typecheck` (`tsc --noEmit`): **Passed** (exit code 0).
- [x] `npm run lint` (`eslint`): **Passed with 0 errors, 5 warnings** (1 unused import in `src/components/home/Hero/Hero.tsx` L4; 4 in `.github/modernize/...`).
- [x] `node tests/seo-regression.cjs`: **10/10 passed**.
- [x] `node tests/checkout-regression.cjs`: **10/10 passed**.
- [x] `node tests/checkout-discount-regression.cjs`: **14/14 passed**.
- [x] `node tests/payment-regression.cjs`: **14/14 passed**.
- [x] `node tests/payment-status-regression.cjs`: **10/10 passed**.
- [x] `node tests/payment-resilience-regression.cjs`: **10/10 passed**.
- [x] `node tests/phonepe-checkout-regression.cjs`: **6/6 passed**.
- [x] `node tests/wishlist-regression.cjs`: **12/12 passed**.
- [x] `node tests/blog-regression.cjs`: **2/2 passed**.
- [x] `node tests/category-regression.cjs`: **10/10 passed**.
- [ ] `node tests/product-workflow-regression.cjs`: **32/34 passed, 2 failed** (failed resolving `../server` modules outside client workspace).
- [ ] `node tests/order-sku-workflow.cjs`: **Failed on startup** (missing `../server/node_modules/reflect-metadata`).
- [ ] Browser E2E scripts (`tests/analytics-browser.mjs`, `checkout-browser.mjs`, `product-workflow-browser.mjs`, etc.): **Not run** (`REQUIRES LIVE TESTING` against running Next.js server + Chrome DevTools).

### Implementation & Verification Checklist (For Next Phase After Approval)
- [ ] Rotate exposed `NEXT_PUBLIC_EMAIL_TRIGGER_SECRET` and `NEXT_PUBLIC_SMTP_PASS`; remove `NEXT_PUBLIC_` prefixes and client-side `triggerOrderEmails`.
- [ ] Fix `Purchase` tracking timing (`COD` in `CheckoutModal`, `UPI`/`Partial COD` in `PaymentStatusPage` on `COMPLETED` only).
- [ ] Audit GTM container (`GTM-T2L93XTX` / deployed `NEXT_PUBLIC_GTM_ID`) and verify Meta Pixel (`577290228444948`), GA4, and Google Ads tags/triggers/variables in GTM Preview.
- [ ] Add `event_id` generation and Meta catalog parameters (`content_ids`, `content_type`, `contents`) to `src/lib/analytics.ts`.
- [ ] Implement `AddPaymentInfo`, `CompleteRegistration`, `Lead`, variant-aware `ViewContent`, and full `Search` tracking.
- [ ] Implement UTM / `fbclid` / `gclid` / `_fbp` / `_fbc` capture and persistence.
- [ ] Implement server-side Meta Conversions API (CAPI) with `event_id` deduplication in backend (`../server`).
- [ ] Fix Footer newsletter form (`Footer.tsx`), Mobile Menu `/account/orders` link (`navigation.ts`), Gift Hamper interactivity (`HamperCard.tsx`), and dead `ProductCardCartButton.tsx`.
- [ ] Add `PhonePeHandoff` cancel cleanup in `CheckoutModal.tsx` and remove debug `console.log` statements.
- [ ] Implement cookie/tracking consent UI + Google Consent Mode v2.
- [ ] Verify end-to-end in live browser with Meta Pixel Helper, Meta Events Manager Test Events, GTM Preview, and GA4 DebugView across COD, Partial COD, and UPI (success + failure + cancel) flows.

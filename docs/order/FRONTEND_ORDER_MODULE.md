# Frontend Order Module

Developer implementation reference for the Next.js storefront.

> **Pre-refactor implementation snapshot:** this comprehensive reference was generated before the checkout reliability refactor on 2026-09-17. Its SKU identity, multiple-image payload, productId request examples, variant checkout blocker, and private Success component descriptions are historical, not current. Read [the current checkout change reference](./frontend-order-workflow-fixes.md) for the replacement contracts and verified behavior. The broader unchanged route, provider, auth, Axios, styling, and unimplemented history/tracking inventory remains useful.

## Scope, evidence, and reading conventions

This document describes the source tree inspected on **2026-09-17**. The frontend declares Next.js **16.2.12**, React **19.2.4**, Redux Toolkit **2.12.x**, Axios **1.19.x**, React Hook Form **7.84.x**, Zod **4.4.x**, Firebase **12.18.x**, and Tailwind CSS **4.x** in `package.json`. Dependency ranges are declarations, not a claim that every installed package has exactly that version.

The relevant bundled Next.js guides were consulted in `node_modules/next/dist/docs/01-app/01-getting-started/03-layouts-and-pages.md` and `05-server-and-client-components.md`. The application uses the App Router, server route wrappers, and client state boundaries described there.

**Source is authoritative.** TypeScript types describe expected contracts; they do not prove runtime backend validation or behavior. Test fixtures demonstrate frontend expectations, not real customer orders. All example personal details, UUIDs, and tokens below are synthetic or existing test fixtures. No environment values or production credentials are reproduced.

The backend source is not part of this frontend analysis. `src/config/env.ts` explicitly identifies the API URL as the NestJS backend URL. Frontend code expects MongoDB-shaped product IDs, but backend controllers, database persistence, idempotency enforcement, token scope, and deployed Firebase rules cannot be verified here.

### Implementation at a glance

| Capability                     | Actual implementation                                                                          |
| ------------------------------ | ---------------------------------------------------------------------------------------------- |
| Persistent shopping bag        | Redux cart plus versioned `hhk-cart` localStorage                                              |
| Checkout                       | Globally mounted, dynamically imported `CheckoutModal`; not a `/checkout` page                 |
| Guest checkout                 | Allowed without signing in; actual backend acceptance and guest image permissions are external |
| Signed-in checkout             | Same form; Axios adds Firebase ID token when available                                         |
| Profile autofill               | Not implemented                                                                                |
| Order creation                 | One service method: `orderService.createOrder()` → `POST /orders`                              |
| Product verification           | Fresh `GET /products/{slug}` requests before image uploads/order POST                          |
| Variants                       | Supported in cart/display; deliberately blocked at checkout                                    |
| Images                         | Local data URLs become Firebase download URLs before order submission                          |
| Retry identity                 | SHA-256 payload fingerprint plus persisted UUID                                                |
| Success                        | Local success view inside modal; order number, total, payment                                  |
| Order history/details/tracking | Not implemented; `src/features/orders/index.ts` is empty                                       |
| Order Redux slice/thunks/hooks | None; cart, UI, auth, and a largely unused checkout draft slice exist                          |
| Payment processing             | `cod` and `partial_cod` selection only; no gateway/UPI transaction                             |

### Contents

1. [Order module overview](#1-order-module-overview)
2. [Folder structure](#2-folder-structure)
3. [Frontend architecture](#3-frontend-architecture)
4. [Complete order flow](#4-complete-order-flow)
5. [Cart integration](#5-cart-integration)
6. [Checkout popup](#6-checkout-popup)
7. [Form management](#7-form-management)
8. [Guest checkout](#8-guest-checkout)
9. [Authenticated user checkout](#9-authenticated-user-checkout)
10. [Order API service](#10-order-api-service)
11. [Axios integration](#11-axios-integration)
12. [Idempotency key](#12-idempotency-key)
13. [Order access token handling](#13-order-access-token-handling)
14. [API request examples](#14-api-request-examples)
15. [Redux integration](#15-redux-integration)
16. [Components documentation](#16-components-documentation)
17. [Hooks documentation](#17-hooks-documentation)
18. [UI states](#18-ui-states)
19. [Order success screen](#19-order-success-screen)
20. [Order history](#20-order-history)
21. [Order details page](#21-order-details-page)
22. [Status timeline UI](#22-status-timeline-ui)
23. [Customization display](#23-customization-display)
24. [Responsive design](#24-responsive-design)
25. [Styling](#25-styling)
26. [Error handling](#26-error-handling)
27. [Loading states](#27-loading-states)
28. [Local storage usage](#28-local-storage-usage)
29. [Environment variables](#29-environment-variables)
30. [Cross-module dependencies](#30-cross-module-dependencies)
31. [Performance optimizations](#31-performance-optimizations)
32. [Debugging guide](#32-debugging-guide)
33. [Complete request lifecycle](#33-complete-request-lifecycle)
34. [File-by-file reference](#34-file-by-file-reference)

## 1. Order module overview

### Purpose and implemented boundary

The frontend converts a browser-persisted cart into a server order: collect contact/shipping/billing details, validate them, verify catalog snapshots, upload personalization images, identify a retry, create the order, retain the returned access token, reconcile purchased cart quantities, and show confirmation.

It is not a complete order-management frontend. There are no implemented order list, detail, cancellation, update, deletion, or tracking screens. The lifecycle currently ends at confirmation and continued shopping. A saved access token does not itself provide a history UI.

### Integration with NestJS

The shared Axios client uses `env.apiUrl`, derived from `NEXT_PUBLIC_API_URL`. Browser requests go directly to the configured API; no frontend order route handler, server action, proxy endpoint, or database driver is involved. The order endpoint is `ENDPOINTS.ORDERS`, whose value is `/orders`.

The create service expects an `ApiResponse<OrderCreateResponse>` envelope and returns `response.data.data`. The modal expects the inner object to contain `order` and `accessToken`. Prices sent to the API are not client totals: order items carry canonical product IDs, quantities, and optional customization. The displayed estimate and backend-priced confirmation are separate concepts.

### Guests and authenticated users

Both can open and submit checkout. No login gate is applied by `CartSummary` or `CheckoutModal`. The modal reads only auth **status** to label its header. For a signed-in browser, the Axios request interceptor obtains `currentUser.getIdToken()` and adds `Authorization: Bearer …`; for a guest it omits that header. Both may send a previously stored `X-Order-Access-Token`.

### Flow and ownership

```mermaid
flowchart TD
    P[Product detail and customization] --> C[Redux cart]
    C <--> LS[localStorage: hhk-cart]
    C --> D[Cart page or drawer]
    D --> M[CheckoutModal]
    M --> V[React Hook Form and Zod]
    V --> G[Fresh product API verification]
    G --> U[Optional Firebase image uploads]
    U --> K[Persist payload fingerprint and UUID]
    K --> S[orderService.createOrder]
    S --> A[Shared Axios client]
    F[Firebase current-user ID token] -. optional Authorization .-> A
    T[Saved order access token] -. optional custom header .-> S
    A --> B[Configured NestJS API: POST /orders]
    B -. backend persistence not inspected .-> DB[Backend database boundary]
    B --> R[OrderCreateResponse]
    R --> T
    R --> Q[Reconcile purchased cart quantities]
    Q --> O[Success view inside CheckoutModal]
    O --> E[Continue shopping: /products]
    O -. not implemented .-> H[Order history and tracking]
```

MongoDB is not shown as a confirmed backend operation: `_id` validation and source comments indicate MongoDB-oriented IDs, not evidence of the backend's save sequence.

| Layer                    | Role                                                                                      |
| ------------------------ | ----------------------------------------------------------------------------------------- |
| React components         | Cart controls, modal, form sections, previews, success presentation                       |
| React Hook Form/Zod      | Form values, registration, validation, field errors, submission state                     |
| Redux                    | Cart snapshots/quantities, modal identity, auth status, registered draft scaffold         |
| Hooks                    | Typed Redux subscriptions, modal effect/focus logic, auth context, profile query          |
| Service/helper functions | Catalog calls, uploads, payload preparation, retry key, order POST                        |
| Axios                    | Base URL, timeout, JSON headers, credentials, optional Firebase bearer, normalized errors |
| localStorage             | Durable cart, product drafts, last order token, one pending retry fingerprint/key         |
| Firebase                 | Phone authentication and image object storage; not the Order API itself                   |

## 2. Folder structure

This tree includes the direct module and the shared files that materially participate in its flow. The final reference table includes import barrels, support files, tests, and policy content as well.

```text
src/
├── app/
│   ├── layout.tsx
│   ├── cart/page.tsx
│   ├── auth/page.tsx
│   ├── profile/page.tsx
│   ├── products/[slug]/{page.tsx,product-data.ts}
│   ├── globals.css
│   └── theme.css
├── features/
│   ├── cart/
│   │   ├── components/{CartPage,CartDrawer,CartLineItem,CartSummary}.tsx
│   │   └── store/{cart-slice,cart-selectors,cart-hooks,cart-item,cart-storage}.ts
│   ├── checkout/
│   │   ├── components/{CheckoutModal,CheckoutField}.tsx
│   │   ├── checkout-customization.ts
│   │   └── store/{checkout-slice,checkout-hooks,index}.ts
│   ├── orders/index.ts                    # empty export, no order UI
│   ├── products/product-customization.storage.ts
│   ├── auth/{AuthProvider,AuthForm}.tsx
│   │   └── store/{auth-slice,auth-hooks,index}.ts
│   ├── profile/ProfileView.tsx
│   ├── ui/store/{ui-slice,ui-hooks,index}.ts
│   └── user/store/{user-slice,user-hooks,index}.ts
├── components/
│   ├── product/ProductGallery/ProductHero.tsx
│   ├── product/ProductInfo/ProductInfo.tsx
│   ├── product/Customization/{Customization,CustomizationInputs,CustomizationImage}.tsx
│   ├── product/VariantSelector/VariantSelector.tsx
│   ├── product/StickyMobileCTA/StickyMobileCTA.tsx
│   ├── home/ProductShelf/{ProductCard,ProductCardCartButton}.tsx
│   └── layouts/{CartButton/CartButton,UserMenu/UserMenu,Header/Header}.tsx
├── services/
│   ├── order/{order.service,order-access-token.storage,order-submission.storage,index}.ts
│   ├── api/{api,http-client,endpoints,errors,types,index}.ts
│   ├── product/product.service.ts
│   └── customer/customer.service.ts
├── store/{store,index}.ts
│   └── provider.tsx
├── providers/{app-providers,QueryProvider}.tsx
├── hooks/{redux,useAppInitialization}.ts
├── lib/
│   ├── product.ts
│   ├── queryKeys.ts
│   └── firebase/{client,auth,persistence,storage}.ts
├── config/env.ts
└── types/{cart,order,product,api,index}.ts
tests/{checkout-regression.cjs,checkout-browser.mjs}
docs/checkout-customization-audit.md
```

There is **no** `src/app/checkout/`, `src/app/orders/`, `OrderCard`, `OrderTimeline`, `OrderSummary.tsx`, `useOrder`, or `useCheckout` implementation. `Summary` is a private function inside `CheckoutModal.tsx`; `CartSummary` is a different component.

### Responsibility map

| Area                          | Why it exists / what it renders                                             | Primary importer or caller                                |
| ----------------------------- | --------------------------------------------------------------------------- | --------------------------------------------------------- |
| Checkout components           | Form/dialog/estimate/confirmation and labeled inputs                        | `AppProviders` → checkout barrel; modal → field           |
| Checkout customization helper | Validates fresh catalog and prepares API-safe images/items; renders nothing | Modal submit callback                                     |
| Order service/storage         | POST, durable token, durable retry identity; renders nothing                | Modal and order service                                   |
| Cart components/store         | Bag presentation and persisted source of order items                        | Cart route, app providers, product interaction components |
| Auth components/store         | Phone sign-in and session status; not order-form values                     | Auth route, app providers, profile, request interceptor   |
| Profile/customer service      | Fetches and displays name/phone for signed-in account                       | Profile route; not checkout                               |
| UI store                      | Single active modal, shared theme/sidebar/notifications                     | Cart drawer, cart summary, modal                          |
| Product customization         | Inputs, draft persistence, previews before checkout                         | Product hero/info, cart line, modal summary               |
| App/store/query providers     | Mount global UI, hydrate/persist bag, initialize auth/catalog query context | Root layout                                               |
| Types/API/config              | Compile-time contracts and shared transport setup                           | Feature components/services and import barrels            |

## 3. Frontend architecture

### App Router and client/server split

`src/app/layout.tsx` is a Server Component and installs `AppProviders` around the header, route content, and footer. `src/app/cart/page.tsx` is a server wrapper with metadata and returns `<CartPage />`. `/auth` and `/profile` follow the same wrapper pattern. The product detail server page loads data through `getProduct` and renders the client `ProductHero`.

`AppProviders` is a Client Component. Its checkout declaration is an actual excerpt:

```tsx
const CheckoutModal = dynamic(
  () => import("@/features/checkout").then((module) => module.CheckoutModal),
  { ssr: false },
);
```

The modal uses browser crypto, localStorage, DOM focus, body scroll state, and React/Redux hooks. It is explicitly excluded from server rendering. It is rendered unconditionally by the provider after loading; this is **not** an import triggered only by opening checkout. The `open` flag controls visibility/interactivity rather than mount/unmount.

`CheckoutField`, private modal functions, and `StickyMobileCTA` need no separate client directive when imported into the client module graph. Server-rendered route children passed through providers do not thereby all become client modules.

### Provider and component hierarchy

```mermaid
flowchart TD
    L[RootLayout: server] --> AP[AppProviders: client]
    AP --> SP[StoreProvider]
    SP --> AU[AuthProvider]
    AU --> QP[QueryProvider]
    QP --> CHILD[Header / main route content / Footer]
    QP --> CD[CartDrawer]
    QP --> CM[CheckoutModal: dynamic ssr false]
    QP --> TO[Toaster]
    CHILD --> CP[CartPage on /cart]
    CP --> CLI[CartLineItem]
    CP --> CS[CartSummary]
    CD --> CLI
    CD --> CS
    CM --> AF[AddressFields / Section / PaymentOption]
    AF --> CF[CheckoutField]
    CM --> SUM[Summary]
    SUM --> CI[CustomizationImage]
    CM --> SU[Success]
```

### Data ownership and dependency graph

```mermaid
flowchart LR
    CM[CheckoutModal] --> CART[Cart selectors/actions]
    CM --> UI[UI activeModal]
    CM --> AUTH[Auth status selector]
    CM --> RHF[React Hook Form + Zod]
    CM --> PREP[prepareOrderItems]
    PREP --> PROD[productService]
    PREP --> FS[Lazy Firebase storage helper]
    CM --> KEY[Submission storage]
    CM --> OS[orderService]
    OS --> TOK[Order token storage]
    OS --> API[apiClient]
    PROD --> API
    API --> ENV[env config]
    API --> FB[Lazy Firebase auth helper]
    API --> ERR[parseApiError]
```

Cart/UI/auth are Redux state. Form data stays in React Hook Form. `result`, `submitError`, `uploadLabel`, and `busy` are local React state. `inFlight` and `uploadSession` are refs. The registered checkout draft is not the backing store for this form. Orders do not use an async thunk, Redux entity collection, or TanStack Query mutation.

The service is deliberately thin in observable structure: it sends the supplied payload/key and unwraps the response. Uploads, schema validation, cleanup, and success handling remain in the modal/helper. This division explains where to modify each concern; no architectural intent beyond comments and code is asserted.

## 4. Complete order flow

### From product selection to a confirmed create response

1. The product page restores its per-product customization draft and selects a real selectable variant, if applicable.
2. `ProductInfo.add()` checks readiness, image preparation, Spotify syntax, availability, variant selection, and `createCartItem()` result.
3. It computes the proposed next cart with `cartReducer(cart, addItem(cartItem))` and writes it to storage **before** dispatching. A storage failure rejects the add operation and shows a toast.
4. On success it dispatches `addItem`, shows a toast, marks the product button added for 1.8 seconds, and opens the cart drawer with `setActiveModal("cart")`.
5. Cart quantities and lines are edited through Redux. The provider subscription persists changed cart arrays.
6. `CartSummary` changes the active modal to `"checkout"`; because identity is a single string, this also makes the cart drawer closed.
7. Checkout collects shipping/contact, optionally separate billing, and one of two payment selections.
8. React Hook Form invokes the Zod resolver. Invalid values produce field errors and a summary alert; no catalog request, upload, or order POST starts.
9. The valid callback rejects empty-cart or already-in-flight submission, sets a synchronous ref lock, disables controls, and clears the previous submit alert.
10. It takes a copied purchased-item snapshot and creates/reuses an upload-session UUID.
11. `prepareOrderItems()` fetches unique product slugs in parallel, validates every cart line, and rejects unsupported variants or stale catalog data.
12. Local customization images upload; each returned URL immediately updates both the snapshot and Redux. All successful sibling uploads settle before a failing line is reported.
13. Shipping/billing values are cleaned and the final order payload is assembled. Customer fields are derived from **shipping**, not auth profile.
14. `getOrderSubmissionKey(payload)` hashes the actual finalized body and persists/reuses its UUID.
15. The modal explicitly saves the latest Redux cart again. Failure here blocks POST even if uploads succeeded.
16. `orderService.createOrder()` sends the key, optional old order token, and body through shared Axios. The interceptor may add a Firebase ID bearer.
17. The service unwraps the create response. The modal saves a truthy returned access token.
18. `completeCheckout(orderedItems)` subtracts only submitted matching lines/quantities. Product drafts no longer represented in the remaining bag are cleared.
19. Checkout draft resets, form resets, local result is set, pending key is removed, and upload session is cleared.
20. `finally` releases the lock, clears busy/upload label. The local result branch renders confirmation ahead of the now-empty cart branch.

Failures retain form/cart and retry identity where available. Successful uploads may change image sources from local data to remote URLs even when no order is created. No automatic API retry or redirect to history occurs.

### Sequence: successful non-variant checkout

```mermaid
sequenceDiagram
    actor User
    participant Cart as CartSummary / Redux cart
    participant Modal as CheckoutModal
    participant Form as RHF + Zod
    participant Catalog as Product API
    participant Storage as Firebase Storage
    participant Local as localStorage
    participant Service as orderService / Axios
    participant Backend as NestJS API
    User->>Cart: Checkout
    Cart->>Modal: activeModal = checkout
    User->>Form: Enter details and Place Order
    Form->>Modal: Valid parsed values
    Modal->>Modal: Lock and copy submitted cart snapshot
    Modal->>Catalog: GET each unique slug
    Catalog-->>Modal: Fresh product records
    opt Local customization images
        Modal->>Storage: Upload and resolve download URLs
        Storage-->>Modal: HTTPS URLs
        Modal->>Cart: Replace successful image sources
        Cart->>Local: Save updated cart through subscription
    end
    Modal->>Local: Persist/reuse fingerprint + UUID
    Modal->>Local: Explicitly persist latest cart
    Modal->>Service: createOrder(payload, key)
    Service->>Backend: POST /orders with identity headers
    Backend-->>Service: Envelope containing order + accessToken
    Service-->>Modal: Unwrapped result
    Modal->>Local: Save token
    Modal->>Cart: Reconcile purchased quantities
    Modal->>Local: Clear orphan drafts and submission record
    Modal->>Form: Reset defaults
    Modal-->>User: Confirmation in same modal
```

## 5. Cart integration

### Canonical cart types

Actual declarations from `src/types/cart.ts`:

```ts
export interface CartItem {
  productId: string;
  variantSku?: string;
  quantity: number;
  product: CartProductSnapshot;
  selectedVariant?: CartVariantSnapshot;
  customization?: CartCustomization;
}

export interface CartCustomization {
  text?: string;
  /** Local data URLs until checkout; Firebase download URLs after upload. */
  images?: string[];
  spotifyLink?: string;
}
```

`CartProductSnapshot` holds `name`, `slug`, optional `image`, and numeric `price`. `CartVariantSnapshot` holds `sku`, `name`, string `attributes`, `price`, and optional `imageUrl`. A full catalog product is not retained in the canonical bag.

### Persisted envelope example

This is the v2 shape written by `writeCartStorage`, using existing checkout test values and a shortened illustrative remote image URL:

```json
{
  "version": 2,
  "items": [
    {
      "productId": "checkout-test-product",
      "quantity": 1,
      "product": {
        "name": "Test custom gift",
        "slug": "test-custom-gift",
        "price": 100
      },
      "customization": {
        "text": "Happy Birthday",
        "images": [
          "https://firebasestorage.googleapis.com/v0/b/test/o/image?alt=media"
        ],
        "spotifyLink": "https://open.spotify.com/track/123"
      }
    }
  ]
}
```

Before upload `images` contains full `data:image/...;base64,...` strings. Blob/object URLs and `File` objects are not the persisted representation. An API request later uses the freshly resolved product `_id`, not necessarily this cart `productId`.

### Identity, merge behavior, and quantity rules

Actual identity:

```ts
export const getCartItemKey = (
  item: Pick<CartItem, "productId" | "variantSku">,
) => `${item.productId}::${item.variantSku ?? ""}`;
```

Customization is **not** part of this key. Adding the same product/SKU merges quantities and replaces the product, selected variant, and customization snapshots with the most recent addition. Two differently personalized copies of the same product/SKU cannot coexist as separate lines. The regression test explicitly checks this behavior.

Quantities are clamped/truncated to 1–100 on add/update, and storage hydration clamps positive numeric quantities. Increment stops at 100; decrement at one removes the line. `updateQuantity` removes the line for nonfinite or below-one input. Order preparation independently requires integer quantities 1–100 and 1–100 cart lines. The cart UI does not enforce a maximum of 100 distinct lines when adding.

`selectCartItemCount` sums quantities, not line count. `selectCartItemQuantity(productId, variantSku)` aggregates matches. `selectCartItemById(key)` looks up this composite key despite the selector's name.

### Pricing, images, and totals

`getCartItemPrice` uses selected variant price if present, otherwise snapshot price. Product price helpers use `variant?.price ?? product.pricing`: explicit zero is preserved. `isProductPrice` rejects negative, nonfinite, unsafe, or more-than-two-decimal values.

Subtotal is computed with integer-paise intermediate rounding:

```ts
export const selectCartSubtotal = createSelector(
  selectCartItems,
  (items) =>
    items.reduce(
      (total, item) =>
        total + Math.round(getCartItemPrice(item) * 100) * item.quantity,
      0,
    ) / 100,
);
```

`selectCartTotal` aliases subtotal. `selectCartSavings` always returns zero, so the savings row never displays. No coupon, tax, shipping quote, delivery-option choice, or calculated discount is implemented in checkout.

`productCurrency` formats INR with `en-IN` and zero-to-two fractional digits. Cart and checkout estimates use rupees; success formats backend `grandTotal / 100`. This conversion is observable code behavior; the other response price fields are typed numbers without documented units in their declarations.

Cart image precedence is variant `imageUrl`, product snapshot `image`, then `/images/utils/no-image.jpg`. The cart product snapshot is created from selected variant image or sorted catalog image.

### Hydration and migration

`readCartStorage` accepts raw arrays and envelopes with version 1, version 2, or no version. Other envelope versions yield an empty bag. It validates names/slugs/IDs/prices/quantities/SKUs, filters images to allowed source forms, copies only string attributes, normalizes old customization keys, and merges duplicate product/SKU records. Latest snapshots win while quantities merge.

The provider dispatches `hydrateCart`, immediately writes the migrated v2 envelope, and subscribes to later changes. Cart storage changes in another tab, or a clear-storage event with null key, trigger hydration. This is synchronization, not transaction-safe distributed checkout locking.

### Checkout preparation and success reconciliation

Checkout subscribes to `selectCartItems` and `selectCartSubtotal`. It does not consume localStorage directly to build a request. It calls storage helpers only to persist the latest Redux items and retry metadata.

The prepared request excludes display name/image/slug/price, cart SKU, and attributes. Fresh catalog verification maps each cart ID to `_id` and checks availability/pricing/capabilities before submission. A product with any variants or selected SKU is blocked until ID mapping is supported.

`completeCheckout` does not blindly clear the whole cart. It finds submitted lines by product/SKU key, compares text/Spotify/image array contents, subtracts the submitted quantity only when personalization still matches, and keeps positive remainders or changed/unsubmitted lines. This protects changes made while a request is pending, but does not prevent separate tabs from creating separate orders.

## 6. Checkout popup

### Lifecycle and open/close behavior

`CheckoutModal()` takes no props. It is mounted under global providers, reads `selectActiveModal`, and considers itself open only for `"checkout"`. Closed content remains mounted with `pointer-events-none`, `aria-hidden`, and `inert`, enabling transitions and retaining form state.

The `close` callback returns immediately during `inFlight.current`. Otherwise it clears a success result if one exists and sets the active modal to null. Closing an ordinary form does **not** reset values, submit errors, upload session, or the persisted submission key. Reopening within the same provider lifetime restores those local values. Reloading resets the form because form/address data is not persisted.

Ways to close:

| Interaction                | Behavior                                           |
| -------------------------- | -------------------------------------------------- |
| Header X                   | Calls close; disabled while RHF submitting or busy |
| Overlay click              | Calls close only when no in-flight operation       |
| Escape                     | Calls close only when no in-flight operation       |
| Empty-bag Explore products | Calls close and navigates to `/products`           |
| Success Continue shopping  | Calls close and navigates to `/products`           |

External code can still dispatch a different active modal; the ref guard applies to the modal's own close interactions, not every Redux writer. There is no route-change cancellation, `AbortController`, browser-unload guard, or user-visible cancel-upload button.

### Overlay, dialog, and animation

The root is `fixed inset-0 z-[90]`; cart drawer is z80, headers z50, product mobile CTA z40. The checkout overlay is black at 55% opacity and transitions opacity. Dialog transitions transform/opacity in 200ms between `translate-y-4 opacity-0` and `translate-y-0 opacity-100`.

The dialog fills the viewport by default. At `sm` it is inset, centered, rounded, and constrained to `max-w-6xl`; at `lg` its vertical inset increases. It is rendered within the provider DOM, not through a portal.

### Scroll locking and keyboard behavior

On open, the effect remembers the body's inline overflow, sets it to `hidden`, and focuses the close button. It adds a window keydown listener for Escape and a boundary Tab trap. Cleanup restores the previous inline overflow and removes the listener. The effect depends on `close` and `open`; `close` depends on `result`, so success causes cleanup/reinstallation and can refocus the close button.

Focusable lookup covers enabled buttons/inputs/selects and links. It wraps Shift+Tab from the first entry and Tab from the last. It does not capture the original trigger for focus restoration, include every possible focusable element type, or enforce that focus cannot move outside the dialog by every method. Controls disabled through a fieldset are not necessarily excluded by the attribute-based selector. Background page content is not made inert when checkout opens; only the closed modal itself is inert. Do not describe this as a fully audited accessibility implementation.

### Rendered sections

| Section            | Contents and interactions                                                                                       |
| ------------------ | --------------------------------------------------------------------------------------------------------------- |
| Header             | Checkout title, Guest checkout/Signed in label, close button                                                    |
| Contact & delivery | Ten shipping/contact fields; name/phone reused as order customer                                                |
| Billing address    | Checked-by-default same-as-shipping checkbox; reveals a second address grid when unchecked                      |
| Payment method     | `cod` and `partial_cod` radio cards; text says UPI is unavailable until secure processing enabled               |
| Submit alert       | Single `role="alert"` block for invalid form or submission failures                                             |
| Order summary      | Images, quantities, variants, personalization, per-line price, estimated subtotal and server-pricing disclaimer |
| Place Order        | Native submit button; disabled/loading/upload-count label while work is running                                 |
| Empty branch       | Shopping bag icon, empty message, Explore products link                                                         |
| Success branch     | Confirmation, returned number/total/payment, Continue shopping                                                  |

The form uses `noValidate` and delegates validation to RHF/Zod. Only the form fieldset scrolls in the main body; summary is another scrollable area. The desktop form is a two-column grid; mobile/tablet form is a flex column with bottom summary. Summary is not an explicitly fixed footer.

### Accessibility implementation

Dialog uses `role="dialog"`, `aria-modal="true"`, and `aria-labelledby="checkout-title"`. Inputs have generated IDs, labels, autocomplete hints, `aria-invalid`, and error-description IDs. Error paragraphs use `role="alert"`; quantity/button updates use live regions where coded. The overlay is removed from Tab order. Controls commonly have 44px minimum targets, though cart quantity buttons are 40px.

CheckoutField marks required fields visually with a hidden-from-AT asterisk and passes `required` to the input. Because `noValidate` is set, native constraint validation does not block submits. Errors are not automatically mapped from server fields into RHF errors; they appear as the one submit alert.

## 7. Form management

### Registration rather than fully controlled checkout inputs

Checkout uses `useForm<CheckoutValues>({ resolver: zodResolver(schema), defaultValues, mode: "onBlur" })`. Inputs/radios/checkbox are connected with `register`. They do **not** use explicit React `value`/`onChange` state pairs or `Controller`. `useWatch({control, name: "billingSame"})` subscribes to the checkbox to decide whether to render billing fields.

Product customization and AuthForm do use controlled React inputs; those are separate forms and do not imply checkout is implemented the same way.

### Defaults and validation rules

Both default addresses start with empty strings and country `IN`. Billing is same as shipping, payment is `cod`.

| Field        | Required/rule in `addressSchema`                 | Display/autocomplete                      |
| ------------ | ------------------------------------------------ | ----------------------------------------- |
| fullName     | Trim, 1–120 characters                           | Full name; `name`                         |
| phone        | Trim; `^\+[1-9]\d{6,14}$`                        | Tel input; explicit country code; `tel`   |
| email        | Exact empty string or valid Zod email            | Optional email; `email`                   |
| addressLine1 | Trim, 1–200                                      | Address; `address-line1`                  |
| addressLine2 | Trim, max 200; empty allowed                     | Apartment, suite, etc.; `address-line2`   |
| city         | Trim, 1–100                                      | `address-level2`                          |
| state        | Trim, 1–100                                      | `address-level1`                          |
| postalCode   | Trim; letters/digits/spaces/hyphens, length 3–12 | `postal-code`; no India-only numeric rule |
| country      | Trim, uppercase; exactly two A–Z letters         | Country code, maxLength 2; `country`      |
| landmark     | Trim, max 200; empty allowed                     | Landmark; no autocomplete hint            |

Email schema does not trim before checking validity, although `cleanAddress` trims it after valid submission. A whitespace-only or whitespace-padded email may therefore fail validation rather than being omitted/cleaned.

Actual conditional billing schema:

```ts
const schema = z.discriminatedUnion("billingSame", [
  z.object({
    shipping: addressSchema,
    billingSame: z.literal(true),
    // Hidden billing fields must not prevent submission when shipping is used.
    billing: z.custom<z.infer<typeof addressSchema>>(),
    paymentMethod: z.enum(["cod", "partial_cod"]),
  }),
  z.object({
    shipping: addressSchema,
    billingSame: z.literal(false),
    billing: addressSchema,
    paymentMethod: z.enum(["cod", "partial_cod"]),
  }),
]);
```

This avoids requiring a hidden blank billing address when same-as-shipping is selected. When false, the second address must satisfy identical validation, including its own phone/name. Billing fields are not copied automatically from shipping. `billingSame` is a frontend-only switch, omitted from the API body.

### Cleaning, errors, and reset

`cleanAddress` trims names/phone/address/city/state/postal code, uppercases country, and omits empty optional email/addressLine2/landmark. Customer name/phone/email are copied from this cleaned shipping object. Different billing is cleaned and included; otherwise billing is omitted and backend defaulting is outside this code.

RHF exposes `errors` and `isSubmitting`; local `busy` spans preparation, storage, POST, and cleanup. Field errors appear inline. The invalid-submit callback sets a general highlighted-fields message. On valid submit, the previous submit error is cleared; on failure it is replaced. Editing fields alone does not explicitly clear the general alert.

`reset()` executes only after successful create/cleanup, restoring defaults. `clearCheckoutDraft()` is also dispatched, but the modal never reads or updates that draft. Close, API failure, upload failure, and reload do not all have the same reset semantics: close retains mounted form values; failure retains them; reload creates defaults.

### Autofill and guest/signed-in differences

HTML autocomplete hints support browser-managed fill. There is no source call reading stored auth profile, Redux `auth.user`, `customerService.getMe`, or `checkoutDraft` into form defaults or `reset`. Signed-in users manually enter the same fields as guests. No address book, customer lookup, previous-order reuse, or token-to-address restoration exists.

## 8. Guest checkout

Guest means no available Firebase current-user ID token. Checkout does not require OTP or account registration. Required fields are shipping full name, country-code phone, address line 1, city, state, postal code, and country; separate billing requires the same set when enabled. Email, line 2, landmark, and customization are optional. Payment selection has a default but is validated against two options.

```mermaid
flowchart TD
    G[Guest opens checkout] --> F[Enter contact / shipping / optional billing]
    F --> V[Validate and verify catalog]
    V --> U[Upload optional images under existing bucket rules]
    U --> K[Save fingerprint and UUID]
    K --> P[POST /orders without Firebase Authorization]
    OLD[Previously saved order token] -. optional X-Order-Access-Token .-> P
    P --> R[Expected backend order + accessToken]
    R --> S[Save last access token in localStorage]
    R --> C[Reconcile bag / show confirmation]
```

The frontend does not create an anonymous Firebase auth user for guests. Guest upload acceptance depends on deployed bucket rules, which are not defined in the inspected frontend. Non-image orders do not need the upload helper.

Cart/customization data persists; checkout contact/address values do not. The submission record contains only a hash and UUID, not a saved request or personal-address object. The raw returned order token is durable localStorage data and is reused by later **create** requests. There is no implemented guest order-retrieval API or screen.

## 9. Authenticated user checkout

### Firebase session integration

`AuthProvider` initializes browser auth, requests `browserLocalPersistence`, and listens with `onIdTokenChanged`. It populates Redux `AuthUser` with UID/name/phone using Firebase values and a UID-matched `hhk_auth_profile` fallback. Missing/unusable auth initializes status to unauthenticated. Persistence setup failure is swallowed before registering the token listener.

Login elsewhere in the app uses `AuthForm`: controlled full name, Indian phone, six-digit OTP, invisible reCAPTCHA, `signInWithPhoneNumber`, and confirmation. Successful verification updates displayName, stores profile fallback, refreshes ID token with `getIdToken(true)`, dispatches authenticated user, and navigates to `/profile`. Checkout does not embed this login flow.

### Request identity versus form identity

The modal displays Signed in when Redux status is authenticated. Request identity independently comes from Firebase `currentUser`, obtained by the async Axios interceptor. The interceptor does not read Redux status. During auth initialization or token lookup failures, the label and transmitted authorization may not agree.

`getFirebaseIdToken()` returns null on failures inside its helper, so no bearer is attached in those cases; a dynamic-import initialization failure can still reject the request. No forced refresh/retry-on-401 logic is coded.

| Concern                  | Guest                                     | Authenticated                                     |
| ------------------------ | ----------------------------------------- | ------------------------------------------------- |
| Open checkout            | Allowed                                   | Allowed                                           |
| Contact/address defaults | Blank, country IN                         | Identical blanks, country IN                      |
| Header label             | Guest checkout, including idle auth state | Signed in                                         |
| Order customer           | Shipping fields                           | Shipping fields, not auth profile                 |
| Firebase bearer          | Normally absent                           | Added when current-user token available           |
| Saved order token        | Optional                                  | Also optional; not mutually exclusive with bearer |
| Product/image checks     | Same                                      | Same; bucket authorization may differ externally  |
| History/profile linkage  | Not implemented in checkout               | No order list or customer lookup in checkout      |

### Profile lookup is separate

`ProfileView` runs `useQuery(["customer","me"])` with `customerService.getMe`, enabled only when authenticated, `retry: 1`, and abort signal support. It redirects unauthenticated users to `/auth`, displays a loader, retryable error, name/phone, Continue shopping, and Logout. It has no address editor or orders section.

Logout signs out Firebase and clears only the stored auth profile. It does not clear cart, order access token, submission metadata, product drafts, or the shared query cache. Therefore the saved order token is not account-scoped by this frontend.

## 10. Order API service

### Only implemented method: `orderService.createOrder`

Actual method from `src/services/order/order.service.ts`:

```ts
export const orderService = {
  async createOrder(
    payload: OrderCreateRequest,
    idempotencyKey: string,
  ): Promise<OrderCreateResponse> {
    const accessToken = orderAccessTokenStorage.get();
    const response = await apiClient.post<ApiResponse<OrderCreateResponse>>(
      ENDPOINTS.ORDERS,
      payload,
      {
        headers: {
          "Idempotency-Key": idempotencyKey,
          ...(accessToken ? { "X-Order-Access-Token": accessToken } : {}),
        },
      },
    );
    return response.data.data;
  },
};
```

| Property                       | Behavior                                                                          |
| ------------------------------ | --------------------------------------------------------------------------------- |
| Purpose                        | Create an order from finalized validated/prepared checkout data                   |
| Endpoint/method                | `POST /orders`, relative to `env.apiUrl`                                          |
| Inputs                         | `OrderCreateRequest`, caller-provided idempotency string                          |
| Required custom header in call | `Idempotency-Key`                                                                 |
| Conditional header             | `X-Order-Access-Token` if storage returns truthy token                            |
| Shared headers                 | JSON Accept/Content-Type; optional Firebase Authorization                         |
| Credentials                    | Shared client `withCredentials: true`; cookies may be included by browser         |
| Response                       | Inner `OrderCreateResponse`, not the entire Axios response/envelope               |
| Errors                         | Rejects propagated normalized `ApiError` or other request failure; no local catch |
| Retry/cancellation             | No retry loop; no signal argument; caller controls manual retry                   |
| Token persistence              | Service reads token, but modal stores returned token                              |
| Runtime validation             | None in service for payload/key/response; TypeScript only                         |

No `getOrders`, `getOrder`, `updateOrder`, `deleteOrder`, or cancellation method exists. `/orders` constant does not imply support for GET/PATCH/DELETE. Do not build those calls from guessed backend endpoints.

### Request contracts

| Type                 | Fields                                                                                                                    |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `OrderCustomer`      | name, phone, optional email                                                                                               |
| `OrderAddress`       | fullName, phone, optional email, addressLine1, optional addressLine2, city, state, postalCode, country, optional landmark |
| `OrderItemRequest`   | productId, optional variantId, quantity, optional `{text,images,spotifyLink}`                                             |
| `OrderCreateRequest` | customer, shipping, optional billing, items, paymentMethod                                                                |

`PaymentMethod` type includes `"upi"`; actual form schema permits only `"cod" | "partial_cod"`. `OrderItemRequest.variantId` exists in the contract but no current preparation branch produces it. Cart SKU is not sent instead.

### Response contracts

`OrderCreateResponse` contains `order: OrderResponse` and `accessToken: string`. `OrderResponse` contains orderNumber, status, pricing, shipping, billing, payment, timeline, items, createdAt, and updatedAt.

`OrderPricing`: currency `INR`, subtotal, discount, shippingFee, grandTotal. `OrderPayment`: method and status. Response items contain productId, optional variantId, name, optional slug/imageUrl, quantity, unitPrice, subtotal, optional string attributes and customization. Timeline is an array of `{status,timestamp}`. These are not all rendered in the current UI.

### Supporting service calls

| Function                                            | Endpoint                                           | Used during order flow?                                 | Return handling                                |
| --------------------------------------------------- | -------------------------------------------------- | ------------------------------------------------------- | ---------------------------------------------- |
| `productService.getProductBySlug(slug, options={})` | `GET /products/{encodeURIComponent(slug)}`         | Yes, once per unique slug for every preparation attempt | Full Axios response; helper reads `.data.data` |
| `customerService.getMe(options={})`                 | `GET /customers/me`                                | Profile only; **not checkout autofill**                 | Unwraps `.data.data`                           |
| `uploadCustomizationImage(source,path)`             | Firebase SDK object operation; not NestJS endpoint | Only for nonuploaded customization images               | Resolves `getDownloadURL`; rejects errors      |

## 11. Axios integration

### Instance, base URL, and headers

Actual instance configuration in `src/services/api/api.ts`:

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

`apiClient` is an alias of `api`, not a second instance. `http-client.ts` is a compatibility re-export of the same object. The order service imports through `@/services/api`.

`env.apiUrl` requires a nonempty trimmed URL string and removes one trailing slash. It does not check protocol/URL validity or insert an API version prefix. Timeout accepts any positive finite numeric conversion of `NEXT_PUBLIC_API_TIMEOUT_MS`, with 15000ms fallback. There is no hardcoded order-specific host.

### Interceptors

| Interceptor                     | Behavior                                                                                                                |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Request `attachAccessToken`     | Browser dynamic import of Firebase auth helper; adds bearer if returned token is truthy; skips token access server-side |
| Request `logDevelopmentRequest` | Development-only method and complete URI console info; does not log body/custom headers                                 |
| Response `handleResponse`       | Returns Axios response unchanged                                                                                        |
| Response `handleResponseError`  | Parses to `ApiError`, invokes empty 401 handler, rejects                                                                |

Both request callbacks are registered in the source: logging first, token attachment second. No custom request-body serialization or field renaming is installed; JSON body handling uses Axios defaults. No custom response transformation unwraps the envelope globally; each service handles its own response access.

`handleUnauthorized()` is an intentionally empty placeholder with a stale comment about future authentication. Actual Firebase auth already exists, but 401 does not trigger logout, redirect, refresh, or automatic retry through this handler.

### Normalized error shape

`ApiError` extends Error and carries `status`, `code`, `details`, `isCanceled`, and cause. `parseApiError` preserves an existing ApiError; wraps non-Axios errors without HTTP status; or converts Axios failures using response status/data and Axios cancellation detection.

Message precedence:

1. Nested object `response.data.error.message` when a string.
2. Top-level message array joined with `", "`, or top-level truthy message.
3. String `response.data.error`.
4. Axios error message or fallback `An unexpected API error occurred.`

Code precedence: nested `error.code` string, top-level `code` string, then Axios `error.code`. Note the separate legacy-looking `src/types/api.ts` interface has `errorCode`; the transport parser does **not** extract that property. The runtime class is imported from `services/api`, not `types/api`.

Browser CORS/cookie policy and backend accepted headers are external configuration. Since requests include credentials and custom headers, inspect preflight failures before concluding the order controller is broken. No frontend CORS enforcement configuration is provided here.

## 12. Idempotency key

### Location and purpose

`src/services/order/order-submission.storage.ts` implements retry identity. `CheckoutModal` calls it **after** product verification, image uploads, cleaning, and payload construction. This ensures the fingerprint covers the request that will actually be sent, including uploaded image URLs rather than unstable local upload inputs.

The helper's source comment states: “Reuse an unchanged order's idempotency key across failures and page reloads.” The frontend presents the same key to the server for unchanged retries. Actual duplicate prevention depends on backend enforcement; a UUID header by itself does not guarantee exactly-once creation.

### Generation and stored record

Actual hashing excerpt:

```ts
const bytes = await crypto.subtle.digest(
  "SHA-256",
  new TextEncoder().encode(JSON.stringify(payload)),
);
const fingerprint = Array.from(new Uint8Array(bytes), (byte) =>
  byte.toString(16).padStart(2, "0"),
).join("");
```

The fingerprint is 64 lowercase hexadecimal characters. It is calculated from ordinary `JSON.stringify`, not a recursively sorted/canonical JSON algorithm. Array order and object-property serialization order matter. The modal constructs the payload consistently, but the helper does not normalize an arbitrarily reordered caller object.

The storage record has exactly this structure:

```ts
JSON.stringify({ fingerprint, key });
```

It is saved at `hhk-order-submission`. The key is generated with `crypto.randomUUID()`. A saved key is reused only if the saved parsed value is an object, the fingerprint matches, the key is a string, and it matches the UUID-shaped regex `^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$` (case-insensitive). That reuse regex checks shape, not specifically UUID version/variant bits.

### Decision flow

```mermaid
flowchart TD
    P[Final OrderCreateRequest] --> H[SHA-256 of JSON.stringify payload]
    H --> READ[Read hhk-order-submission]
    READ --> MATCH{Matching fingerprint and UUID-shaped key?}
    MATCH -->|yes| REUSE[Return saved key]
    MATCH -->|no or invalid record| NEW[crypto.randomUUID]
    NEW --> SAVE[Save fingerprint and key]
    SAVE --> OK{Write succeeds?}
    OK -->|yes| POST[Allow order POST]
    OK -->|no| BLOCK[OrderSubmissionStorageError; no POST]
    REUSE --> POST
    POST --> RESPONSE{Create succeeds?}
    RESPONSE -->|failure| KEEP[Keep record for manual retry]
    RESPONSE -->|success| CLEAR[Remove record after success setup]
```

### Reuse, retry, and invalidation

| Situation                                                         | Actual behavior                                                                          |
| ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Network/timeout/500 after request                                 | Key retained; manual retry of same final body reuses it                                  |
| Close/reopen without success                                      | Record retained; form retained within mounted modal                                      |
| Reload after failed order                                         | Record and cart retained, but form reset; user must re-enter matching details            |
| Uploaded images already in cart                                   | Recognized Firebase URLs reused, allowing payload to match                               |
| Change customer/address/payment/quantity/customization/item order | Different serialized body → new key and replacement of single saved record               |
| Corrupt record/invalid JSON/nonmatching key                       | Ignored; new UUID saved if possible                                                      |
| Storage read failure                                              | Caught; tries to create/save a replacement                                               |
| Storage write failure for new key                                 | Submission blocked with storage-specific visible error                                   |
| Matching record readable but write would fail                     | Helper returns saved key without writing; subsequent explicit cart write may still block |
| Successful order                                                  | `clearOrderSubmission` called; later equivalent new checkout gets a new UUID             |
| Cleanup remove failure                                            | Swallowed; residual record can be reused later                                           |

No expiry, timestamp, request-body backup, automatic backoff, retry count, conflict-key reset, or lock shared between tabs exists. Only one record is retained. Returning to an older body after replacing its record generates a fresh key; it does not recover older UUIDs. Concurrent tabs can race on read/write or submit different bodies. A reload that changes uploaded URLs or entered details creates a new key, even if the user believes it is the same intended purchase.

### Two distinct UUIDs and two duplicate safeguards

| Mechanism                | Lifetime / responsibility                                                                                            |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| `uploadSession.current`  | In-memory UUID for Firebase path grouping; survives failed attempts and close/reopen, not reload; cleared on success |
| Persisted submission key | UUID tied to finalized serialized order body; survives reload; sent as Idempotency-Key                               |
| `inFlight.current`       | Synchronous same-modal double-submit guard spanning async work                                                       |
| Disabled/loading UI      | Makes ordinary repeated clicking unavailable; not an independent server guarantee                                    |

Do not use the upload-session UUID as the HTTP idempotency key. The former identifies image paths before payload finalization; the latter identifies the complete request.

```mermaid
sequenceDiagram
    actor User
    participant Modal
    participant Local as localStorage
    participant API as Backend
    User->>Modal: Submit body A
    Modal->>Local: Store hash(A), key K
    Modal->>API: POST A, Idempotency-Key K
    API--xModal: Response missing or request fails
    Modal-->>User: Retryable alert; unlock
    User->>Modal: Retry unchanged details
    Modal->>Local: Find hash(A), return K
    Modal->>API: POST A, Idempotency-Key K
    Note over API: Backend must enforce replay/deduplication
    API-->>Modal: Create result
    Modal->>Local: Clear submission record
```

### Conflict behavior and operational caution

For HTTP 409, modal text distinguishes code `IDEMPOTENCY_CONFLICT` or a message containing `different request` from other conflicts. It does not automatically discard or rotate a matching key. Review the actual body/server response when debugging. Deleting retry metadata after an uncertain network result can permit a new order if the server already accepted the prior request; the debugging guide does not recommend blind deletion.

Web Crypto availability and secure-context requirements are not feature-detected in this helper. A crypto error outside storage handling reaches the modal's generic failure message. Hash creation happens before the try/catch for record reading, so it is not converted to `OrderSubmissionStorageError`.

## 13. Order access token handling

### Source, storage, and subsequent requests

The raw token comes from the expected inner create response `accessToken`. The modal stores it only when truthy. `orderAccessTokenStorage` uses `hhk-order-access-token` in **localStorage**, not sessionStorage, cookies, Redux, URL params, or the checkout draft.

```mermaid
flowchart LR
    B[POST /orders response data.accessToken] --> M[CheckoutModal]
    M --> S[orderAccessTokenStorage.set]
    S --> L[localStorage: hhk-order-access-token]
    L --> G[orderAccessTokenStorage.get]
    G --> O[Later orderService.createOrder]
    O --> H[X-Order-Access-Token header]
```

The service reads the token at call time. It is not attached globally to every Axios request. Catalog and `/customers/me` calls do not receive this header through the order service. There is no subsequent get-order call using it.

### Storage helper behavior

| Operation                            | Behavior                                                   |
| ------------------------------------ | ---------------------------------------------------------- |
| get on server                        | Returns null                                               |
| get browser                          | Returns raw stored string; catches storage failure as null |
| set on server or falsy input         | No-op                                                      |
| set truthy token                     | Saves raw string; overwrites previously stored token       |
| set storage error                    | Swallowed; order is still reported successful              |
| clear/expiry/version/account mapping | No helper implemented                                      |

The frontend retains only the last token, not a mapping by orderNumber or Firebase UID. No token format, expiry, signature, or scope is inspected. Missing/falsy response token leaves an older token unchanged. The type requires a string, but response bodies are not runtime-validated.

### Security observations and limits

The token is readable by same-origin JavaScript and browser tools; it is not protected as an HttpOnly cookie. Do not paste raw values into logs, screenshots, issues, analytics, or examples. The code does not encrypt it or bind storage to a signed-in account. Signing out does not remove it, and signing into another account may send it alongside that account's Firebase bearer on a later create request.

The response success view never exposes the token visually. Storage failure is silent, so successful confirmation does not prove durable token retention. Backend token hashing, expiry, rotation, authorizations, and whether the token grants one order or multiple orders are unverified. Firebase Storage download URLs are a separate access-bearing artifact and should also be treated as potentially sensitive.

## 14. API request examples

### Example provenance

The following examples distinguish **literal existing fixtures** from **illustrations derived from types/code**. They are not captured production traffic. HTTP success status for the real Order API is not specified by the service; the browser fixture uses 200. Do not infer a live 201/200 contract from Axios generic types.

### A. Order creation: headers and body

Relative request as constructed by the frontend; placeholders denote runtime secrets/values:

```http
POST /orders
Accept: application/json
Content-Type: application/json
Idempotency-Key: <crypto.randomUUID result for finalized body>
X-Order-Access-Token: <previously stored token, only when present>
Authorization: Bearer <Firebase ID token, only when available>
```

Credentials are enabled on the Axios request; a Cookie header, if any, is browser-controlled, not explicitly built in `orderService`.

This illustrative body combines the browser fixture's shipping values with the actual helper-generated item contract. Firebase URL is shortened; actual upload resolves the full download URL:

```json
{
  "customer": { "name": "Test Buyer", "phone": "+919876543210" },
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
      "productId": "507f1f77bcf86cd799439011",
      "quantity": 1,
      "customization": {
        "text": "Happy Birthday",
        "images": [
          "https://firebasestorage.googleapis.com/v0/b/test/o/image?alt=media"
        ],
        "spotifyLink": "https://open.spotify.com/track/123"
      }
    }
  ],
  "paymentMethod": "cod"
}
```

BillingSame true omits billing. With false, body includes another cleaned `OrderAddress` under `billing`. A plain item is exactly `{ "productId": "507f1f77bcf86cd799439011", "quantity": 2 }` in the ordinary-item regression fixture. Prices, SKU, shipping estimate, auth UID, billingSame, and notes are not request fields produced by this flow.

### B. Order success response

Literal minimal body from `tests/checkout-browser.mjs`:

```json
{
  "success": true,
  "data": {
    "accessToken": "saved-guest-token",
    "order": {
      "orderNumber": "TEST-ONLY",
      "pricing": { "grandTotal": 10000 },
      "payment": { "method": "cod", "status": "pending" }
    }
  }
}
```

This fixture intentionally omits many required TypeScript properties. It shows the fields the success UI actually reads, not a complete backend response. A complete typed envelope expects a timestamp and a complete OrderResponse including addresses/items/status/timeline/timestamps (see section 10). Neither the service nor fixture validates those fields at runtime.

### C. Order error response

Literal browser fixture for HTTP 500:

```json
{ "success": false, "message": "Test order failure" }
```

The parser produces status 500 and that message; checkout replaces it with its temporary-unavailable/cart-safe message. Supported nested conflict format, illustrated from parser/modal branches rather than observed backend traffic:

```json
{
  "success": false,
  "error": {
    "code": "IDEMPOTENCY_CONFLICT",
    "message": "Retry contains a different request"
  }
}
```

When HTTP status is 409, that code selects the retry-mismatch text. A validation illustration accepted by the parser is `{ "message": ["phone must be valid", "items must not be empty"] }` with HTTP 400; the UI displays the joined string. A network failure has **no HTTP response body/status**, so it cannot be documented as an invented JSON server response.

### D. Checkout catalog verification

```http
GET /products/test-custom-gift
Accept: application/json
Content-Type: application/json
Authorization: Bearer <Firebase ID token, only when available>
```

No body, no idempotency header, and no order-token header are supplied for this GET. The literal browser fixture contains the fields preparation inspects:

```json
{
  "success": true,
  "data": {
    "_id": "507f1f77bcf86cd799439011",
    "productId": "checkout-test-product",
    "pricing": 100,
    "variants": [],
    "isAvailable": true,
    "customization": { "text": true, "images": true, "spotifyLink": true }
  }
}
```

The complete expected Product includes additional catalog fields declared in `src/types/product.ts`. No dedicated catalog-error fixture is used by this checkout browser script. The same `ApiErrorPayload` parser applies; for example, a typed-format illustration `{ "message": "Product not found" }` at 404 reaches the checkout submit alert. That text is not asserted as a real backend message.

### E. Profile customer lookup, not a checkout request

```http
GET /customers/me
Accept: application/json
Content-Type: application/json
Authorization: Bearer <Firebase ID token when available>
```

No request body. Type-derived synthetic response:

```json
{
  "success": true,
  "timestamp": "2026-09-17T00:00:00.000Z",
  "data": { "fullName": "Test Buyer", "phoneNumber": "+919876543210" }
}
```

Errors use the same transport parser; ProfileView does not expose server text and instead shows its generic connection/retry UI. No concrete customer-error response fixture was found in the checkout tests.

### F. Firebase image operation

Actual frontend SDK call rather than a fabricated NestJS HTTP contract:

```ts
const task = uploadBytesResumable(ref(storage, path), blob, {
  contentType: blob.type,
});
```

The helper awaits upload task, then `getDownloadURL(snapshot.ref)`. Source images must be supported base64 image URLs and at most 20MiB. The SDK manages its own URLs/auth/headers; Order API headers are not passed to it.

The browser harness intercepts a Firebase upload rejection with HTTP 403 and fixture `{ "error": { "code": 403, "message": "Test upload denied" } }`. Runtime Firebase SDK errors are caught and wrapped as `CustomizationUploadError`; the frontend does not directly parse this fixture with `parseApiError`.

### G. Provider initialization traffic

`useAppInitialization` requests `GET /health` and prefetches categories (levels 0 and 1), category tree, featured products, and new arrivals (limit 8). These are background application/catalog operations, not prerequisites explicitly awaited by checkout. They have shared JSON/bearer behavior and no order-specific headers/body. The health type includes database status but does not prove MongoDB or order persistence. No order lookup or order prefetch is hidden in this initialization path.

## 15. Redux integration

### Registered state versus order-local state

Actual reducer registration in `src/store/store.ts`:

```ts
reducer: {
  auth: authReducer,
  cart: cartReducer,
  wishlist: wishlistReducer,
  preferences: userPreferencesReducer,
  checkoutDraft: checkoutDraftReducer,
  ui: uiReducer,
},
```

`makeStore()` creates the store. `StoreProvider` uses a lazy `useState(makeStore)` to retain one store per mounted provider boundary. Redux DevTools is enabled outside production. RootState/AppStore/AppDispatch are inferred from the factory.

There is no `orders` reducer, order async thunk, order selector, or Redux persisted order result. No comment establishes that avoiding Redux for order entities is an intentional long-term design decision. The observable pattern is component-local result/submission state around a direct service call. Redux infrastructure is used for surrounding cart/UI/auth concerns.

### Cart reducers and their callers

| Action                      | Payload              | Behavior / current relevant caller                                                                     |
| --------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------ |
| `addItem`                   | CartItem             | Merge by product/SKU or append; product detail and unused product-card add component                   |
| `removeItem`                | Composite key        | Remove line; CartLineItem trash button                                                                 |
| `incrementQuantity`         | Key                  | Clamp increment; CartLineItem plus                                                                     |
| `decrementQuantity`         | Key                  | Decrement/removal at one; CartLineItem minus                                                           |
| `updateQuantity`            | `{key,quantity}`     | Update/clamp or remove invalid/below-one value; exported, not the line's current button implementation |
| `replaceCustomizationImage` | `{key,source,url}`   | Replace matching source strings; checkout upload callback                                              |
| `completeCheckout`          | Submitted CartItem[] | Reconcile only matching purchased snapshot/quantity; checkout success                                  |
| `clearCart`                 | None                 | Remove all lines; CartPage Clear cart                                                                  |
| `hydrateCart`               | CartItem[]           | Replace items and set hydrated true; provider initialization/storage events                            |
| `setCart`                   | CartItem[]           | Replace items without marking hydrated; exported scaffold/tooling capability                           |

No cart async thunk performs order creation. Reducers use Redux Toolkit mutation syntax, while persistence and API side effects stay outside reducers.

### Selectors

| Selector                         | Output / purpose                                   |
| -------------------------------- | -------------------------------------------------- |
| `selectCartState`                | `{items, hydrated}`                                |
| `selectCartItems`                | CartItem[]                                         |
| `selectCartHydrated`             | Whether initial browser restore occurred           |
| `selectCartItemCount`            | Memoized sum of quantities; header badge           |
| `selectCartSubtotal`             | Memoized rupee estimate; cart and checkout summary |
| `selectCartSavings`              | Constant 0                                         |
| `selectCartIsEmpty`              | Memoized items.length === 0                        |
| `selectCartItemById(key)`        | Selector factory matching composite key            |
| `selectCartItemQuantity(id,sku)` | Selector factory summing product/SKU quantity      |
| `selectCartTotal`                | Alias of subtotal                                  |

### UI and auth slices

`ui.activeModal` is `string | null`, initially null. Checkout open is exact comparison to `"checkout"`; drawer open is comparison to `"cart"`. `setActiveModal` writes that string. Other UI state includes theme, sidebar, and notifications; checkout uses none of those other fields. Notifications in the UI slice are not the `react-hot-toast` messages used for cart storage.

Auth starts `{status: "idle", user: null}`. `setAuthenticatedUser` sets authenticated/user; `setAuthStatus` clears user unless authenticated; `resetAuth` returns idle defaults. The modal reads only `selectAuthStatus`.

### Checkout draft: registered but not active form state

`CheckoutDraftState` starts:

```ts
const initialState: CheckoutDraftState = {
  email: "",
  shippingAddress: null,
  deliveryOptionId: null,
  paymentMethodId: null,
  notes: "",
};
```

`CheckoutAddressDraft` includes name, phone, both address lines, city, state, postalCode, country; it lacks the current form's email and landmark fields. `updateCheckoutDraft(Partial<CheckoutDraftState>)` shallowly assigns state, and `clearCheckoutDraft()` returns initialState. `selectCheckoutDraft` and `useCheckoutDraft` are exported.

Search of current source finds no active form read or dispatch of `updateCheckoutDraft`. Checkout only clears it after success. Notes/deliveryOptionId/paymentMethodId in this scaffold do not imply rendered UI, persistence, or submitted request fields. Do not wire a feature into this slice assuming it already restores the form.

### State transitions

```mermaid
stateDiagram-v2
    [*] --> CartUnhydrated
    CartUnhydrated --> CartReady: hydrateCart from browser storage
    CartReady --> CartReady: add / quantity / remove / cross-tab restore
    CartReady --> DrawerOpen: activeModal = cart
    DrawerOpen --> CheckoutOpen: activeModal = checkout
    CartReady --> CheckoutOpen: CartPage Checkout
    CheckoutOpen --> CheckoutOpen: validation error or failed attempt
    CheckoutOpen --> SuccessVisible: local result + completeCheckout
    CheckoutOpen --> Closed: activeModal = null
    SuccessVisible --> Closed: close clears result
    Closed --> CheckoutOpen: reopen retained form or default reset form
```

`busy`, `isSubmitting`, refs, and `result` in this diagram are not Redux order state. Inspect both Redux DevTools and React/RHF state to debug a submit.

## 16. Components documentation

### `CheckoutModal` — `src/features/checkout/components/CheckoutModal.tsx`

| Concern              | Implementation                                                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Props                | None                                                                                                                |
| Redux reads          | Active modal, cart items/subtotal, auth status                                                                      |
| Store access         | `useStore<RootState>()` for latest cart after asynchronous uploads and reconciliation                               |
| React state          | result, submitError, uploadLabel, busy                                                                              |
| Refs                 | closeButton/dialog DOM references; inFlight lock; uploadSession UUID                                                |
| Form state           | Registered shipping/billing, billingSame, paymentMethod, errors/isSubmitting                                        |
| Child UI             | Private Section/AddressFields/PaymentOption/Summary/Success; CheckoutField; Next Image/Link; customization previews |
| Events               | Submit, invalid submit, X/overlay/Escape close, boundary Tab navigation                                             |
| API interactions     | Fresh product calls through helper, optional uploads, order create                                                  |
| Success side effects | Save token, reconcile cart, cleanup drafts/key, reset form                                                          |
| Failure side effects | Set alert; keep retry data and entered values; finally unlock                                                       |

Implementation combines orchestration and presentation in one file. When splitting it, preserve order of validation → verification → upload → key → durable cart write → POST → reconciliation. Moving key creation earlier changes retry identity; removing the explicit write weakens reload recovery.

### Private modal functions

| Function        | Props/input                                   | State, rendering, and interactions                                                                 |
| --------------- | --------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `Section`       | title, children                               | Stateless section with display-font heading and border/spacing                                     |
| `AddressFields` | prefix `shipping`/`billing`, register, errors | Stateless field grid; constructs dotted RHF names and passes corresponding errors                  |
| `PaymentOption` | value, label, register return                 | Radio input in checked-state styled label; no payment API or local state                           |
| `Summary`       | items, subtotal, submitting, uploadLabel      | Item previews/personalization, estimated subtotal, server disclaimer, submit button; no direct API |
| `Success`       | result, close callback                        | Number, grandTotal/100, payment label/status, Continue shopping; no retrieval request              |
| `cleanAddress`  | parsed address                                | Payload utility; no UI/state                                                                       |
| `errorMessage`  | unknown thrown value                          | Chooses submit alert string; no dispatch                                                           |

These functions are not exported independent feature modules. Their props are internal contracts, not routes or Redux selectors.

### `CheckoutField` — `src/features/checkout/components/CheckoutField.tsx`

Props combine native `InputHTMLAttributes<HTMLInputElement>` with label, optional RHF FieldError, and required UseFormRegisterReturn. It builds IDs by replacing dots in `registration.name` with hyphens, attaches label/error relationships, spreads native/registration props, and renders one input plus optional error paragraph.

It owns no state/effects/API calls. `className` from callers is used on the outer wrapper for grid placement; the input always gets `input-base min-h-11`. It does not inject a danger border on errors, so visual error feedback comes from message/ARIA rather than a dedicated field-error color class.

### `CartPage` — `src/features/cart/components/CartPage.tsx`

No props. Reads hydration/items/empty selectors. Before hydration, shows a pulse placeholder; empty bag displays Continue shopping; populated bag displays heading, Clear cart, a keyed CartLineItem list, and CartSummary. Clear cart dispatches `clearCart` without confirmation. It makes no direct API call and relies on provider persistence.

### `CartDrawer` — `src/features/cart/components/CartDrawer.tsx`

No props. Globally mounted by AppProviders. Reads modal/hydration/empty/items. Renders overlay, sliding right dialog, close button, loading placeholder/empty branch, scrollable compact line list, and drawer-mode summary.

Open effect locks body scroll, focuses X, and registers Escape; cleanup restores overflow. Unlike checkout, it does not implement a Tab trap. Its overlay can enter Tab order when open. Product links and View bag call `close`; Checkout switches active modal directly. It makes no API requests and is not guarded by checkout's inFlight ref.

### `CartLineItem` — `src/features/cart/components/CartLineItem.tsx`

Props: `item: CartItem`, optional `compact=false`, optional `onNavigate`. No local state. Computes key/price/image; renders product image/title links, selected variant name/attributes/SKU, text/Spotify/image personalization, remove button, plus/minus control, line price.

Remove/quantity buttons dispatch synchronous cart actions. Plus disabled at quantity 100; minus at one removes. Links navigate to `/products/{slug}` and call onNavigate if supplied. No customization editor, image-lightbox, order request, or independent persistence callback exists here.

### `CartSummary` — `src/features/cart/components/CartSummary.tsx`

Props: optional drawer=false and onNavigate. Reads subtotal/savings, dispatches activeModal checkout. Page mode renders a card/sticky summary with Checkout. Drawer mode renders Checkout and View bag. Shipping is not computed by the component. There is no per-order API call here and no `disabled` guard on Checkout itself.

### `ProductHero` — `src/components/product/ProductGallery/ProductHero.tsx`

Prop: Product. State: controlled customization, restored flag, image-preparing flag; refs: cleared state and last restored product ID. Determines selected variant from saved SKU/selectable variants with first-variant fallback. Renders ProductGallery and ProductInfo, passing customization/variant callbacks.

Effects restore browser draft, write edits after restore, and listen for `hhk:customization-cleared` to reset a mounted product page. The cleared ref prevents immediate draft resurrection after cleanup. The selected variant is retained when customization clears. It performs no order request.

### `ProductInfo` — `src/components/product/ProductInfo/ProductInfo.tsx`

Props: product, selectedVariant, onVariantChange, customization, onCustomizationChange, ready, preparingImages, onPreparingChange. Local state `added`; memoized rating label. Renders catalog info, price/availability, VariantSelector, CustomizationInputs, add button, wishlist/share, tags, and StickyMobileCTA.

Add handler validates, pre-saves proposed cart, dispatches addition, shows toast, opens drawer, and resets added label after 1800ms. Reset customization clears per-product storage and preserves selection. No Buy now route or order create is invoked here.

### `CustomizationInputs` — `src/components/product/Customization/CustomizationInputs.tsx`

Props: enabled capability booleans, controlled StoredProductCustomization value, functional-state onChange, onReset, onPreparingChange. State: imageError, reading, pendingFiles; refs: reading guard/mounted status. Renders only enabled fields; all-false returns null.

Text is limited to 250 characters. Spotify syntax is displayed inline and rechecked before add/checkout. Multiple JPEG/PNG/WebP/GIF files of at most 20MiB each are read concurrently with FileReader into data URLs and deduplicated against prior values. Temporary File previews appear while reading. Async updates use current state to avoid overwriting concurrent text/Spotify edits. No Firebase upload occurs until checkout.

Reading disables file selection, reset, and image removal and reports preparation to parent to disable purchasing. File-reader failures show alerts; unmounted async completion does not update state. There is no image compression, cropper, total image count limit, or aggregate byte limit in this component.

### `CustomizationImage` — `src/components/product/Customization/CustomizationImage.tsx`

Props: source string or File, alt string. For File/data strings, an effect converts to blob, creates an object URL, and retains source/url association. Cleanup revokes URL and ignores late work. Remote strings skip conversion. Renders Next Image with fill, sizes 96px, unoptimized, object-cover; initial File fallback is no-image.jpg, and original data URL remains a fallback on conversion error.

Used in PDP customization, CartLineItem, and checkout Summary. No click handler/lightbox exists. Unoptimized previews should not be described as image-CDN-optimized.

### Product-related support components

| Component         | Props                                  | Order-related responsibility                                                                             |
| ----------------- | -------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `VariantSelector` | variants, selectedVariant, onSelect    | Active SKU-based option/attribute buttons; exact/fallback matching of real variants, pressed/disabled UI |
| `StickyMobileCTA` | name, price, available, added, onAdd   | Mobile fixed price/Add to bag control; reuses ProductInfo handler                                        |
| `Customization`   | customization flags, attributes        | Static capability/attribute rows, not customer customization values                                      |
| `Price`           | price                                  | Formats rupee product price for info/CTA; no server-order total                                          |
| `Availability`    | available                              | Product availability presentation; no quantity or order API                                              |
| `ProductGallery`  | images, name, variantImage, variantKey | Catalog/variant image presentation upstream of bag; not uploaded-personalization storage                 |
| `ProductCard`     | product, label?, priority?             | Links catalog card to detail; displays price/availability; current implementation has no add button      |

ProductGallery owns a selection object (variant key/image/active URL) and a touch-start ref. It memoizes sorted images and the catalog/variant gallery, inserts a distinct variant image ahead of catalog images, and supplies a placeholder when neither exists. A changed variant resets selection before committing; an invalidated selected URL falls back to the variant or first image. Thumbnail clicks and left/right arrow keys select a clamped index; horizontal touch distance over 45px selects the adjacent image. It renders image count and tab-style thumbnails, with the active hero image prioritized. These are catalog-media interactions, not uploaded-customization lightbox behavior. Price and Availability are stateless and make no API calls.

### `ProductCardCartButton`: unused add path

`src/components/home/ProductShelf/ProductCardCartButton.tsx` exports a component taking Product. If usable variants exist it links to detail as Options; otherwise it validates a base cart item, pre-saves proposed cart, dispatches add, shows toast, opens drawer. No local state/API.

Current source search finds its definition but no importing/rendering caller. ProductCard does not render it. Document it as **unused**, not a live quick-add path. Similarly, ProductInfo's comment saying the drawer is the same sidebar used by CartButton is stale: actual CartButton links to `/cart`.

### Header/auth/profile/shared UI

CartButton reads count/hydration and links to `/cart`; its badge hides until hydrated/nonzero and caps display at 99+. DesktopHeader and MobileHeader render it. UserMenu reads auth status and links to `/profile` or `/auth`; it is not an order-history menu.

AuthProvider's props are children; it supplies auth context and Redux updates. ProfileView takes no props and owns its account query/redirect/display. Their order connection is session/transport identity, not embedded order UI.

The reusable `Button` in `src/components/ui/button.tsx` supports variant/size/icon/native props through cva and cn, but cart/checkout use native buttons with shared CSS utility classes rather than importing it. Installed form libraries do not imply the shared forms directory contains a checkout form.

## 17. Hooks documentation

### Hooks actively used in checkout/cart

| Hook / location                      | Inputs                        | Outputs                                                     | Effects/dependencies                                                       |
| ------------------------------------ | ----------------------------- | ----------------------------------------------------------- | -------------------------------------------------------------------------- |
| `useAppDispatch`, `hooks/redux.ts`   | None                          | Typed Redux dispatch                                        | No own effect; used for cart/UI/draft actions                              |
| `useAppSelector`, same file          | Selector                      | Typed subscribed selected state                             | Re-renders for changed selected value; modal/cart use selectors directly   |
| `useStore<RootState>()`, react-redux | None                          | Store with getState                                         | Modal reads latest cart after awaits; not local captured snapshot          |
| `useForm<CheckoutValues>()`, RHF     | Resolver/defaults/onBlur mode | register, handleSubmit, control, reset, errors/isSubmitting | Manages registered fields, async submit, validation                        |
| `useWatch`, RHF                      | control/name billingSame      | Checkbox value                                              | Subscription selects conditional billing UI                                |
| `useState`                           | Local defaults                | Result/error/label/busy and setters                         | Modal-local UI state, not persistent                                       |
| `useRef`                             | Initial refs                  | Lock/session/DOM references                                 | Ref changes do not render; lock read only callbacks/effects                |
| `useCallback(close)`                 | dispatch/result dependencies  | Stable-enough close function                                | Recreated when result changes                                              |
| `useEffect`, modal                   | close/open                    | No returned data                                            | Overflow/focus/keydown on open, cleanup on dependency change/close/unmount |

There is no custom `useOrder`, `useCheckout`, mutation hook, or async Redux hook initiating orders. The modal file disables `react-hooks/refs` with a comment describing the synchronous event/effect lock; refs must not be moved into render-time reads casually.

### Exported selector wrappers and their current use

| Hook                                                             | File                                      | Output / current usage                                                                             |
| ---------------------------------------------------------------- | ----------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `useCartState`                                                   | features/cart/store/cart-hooks.ts         | selectCartState; exported, not used by current cart/checkout components                            |
| `useCartItems`                                                   | same                                      | selectCartItems; exported, current components select directly                                      |
| `useCheckoutDraft`                                               | features/checkout/store/checkout-hooks.ts | Registered draft; exported but no active checkout consumer                                         |
| `useAppStore`                                                    | hooks/redux.ts                            | Typed AppStore; exported; modal instead uses react-redux useStore                                  |
| `useAuthState`, `useAuthStatus`, `useAuthUser`                   | features/auth/store/auth-hooks.ts         | Redux auth wrappers; useAuthStatus is used by UserMenu; checkout selects directly                  |
| `useActiveModal`                                                 | features/ui/store/ui-hooks.ts             | Current active modal; exported; modal/drawer select directly                                       |
| `useUiState`, `useTheme`, `useIsSidebarOpen`, `useNotifications` | same                                      | Other UI wrappers, not checkout orchestration                                                      |
| `useUserPreferences`                                             | features/user/store/user-hooks.ts         | Currency/language/marketing/reduced-motion preferences; not consumed by checkout pricing/animation |

These wrappers have no side effects or parameters beyond what their definitions show. A wrapper's existence does not establish an implemented flow.

### Auth, profile, product, and provider hooks

`useAuth()` returns isAuthenticated, loading, user, login, verifyOtp, logout from context and throws if used outside AuthProvider. It is used by AuthForm/ProfileView, not the checkout form. AuthProvider memoizes context value and callbacks.

`ProfileView` uses `useQuery` with customer key/auth-enabled condition/retry one and `useEffect` for redirect. `useRouter` handles profile/auth navigation. No create-order callback invalidates that query.

`ProductHero` effects depend on product/productId/firstVariant for restore and customization/productId/restored/variant SKU for persistence. `CustomizationImage` effect depends only on source and cleans its object URL. `CustomizationInputs` effect tracks mounting to protect async reads. ProductInfo memoizes only its rating string, not the full cart.

`useProduct(slug,options)` exists under `hooks/product/useProduct.ts`; it supplies a product-detail TanStack query keyed by products.detail(slug), an abort signal, and enabled nonempty slug. It is **not** used in `prepareOrderItems`, which directly calls the service; nor is it the server detail route's loader.

`useAppInitialization()` starts health/catalog prefetch once using a ref; returns initializing/initialized/error state. QueryProvider calls it but does not gate checkout on the returned state. It uses an isMounted guard for local state and does not fetch orders.

Header uses `useSyncExternalStore` with matchMedia `(min-width: 64rem)` to select dynamic mobile/desktop header. StoreProvider uses a lazy state factory and an effect for hydration/subscription/storage listeners. These are cross-module infrastructure, not order data hooks.

## 18. UI states

| State                 | Trigger                                  | User-visible behavior                                                      | Exit                               |
| --------------------- | ---------------------------------------- | -------------------------------------------------------------------------- | ---------------------------------- |
| Cart unhydrated       | Initial mount before provider effect     | Cart page large pulse block; drawer line placeholder; hidden count badge   | hydrateCart                        |
| Empty bag             | No cart lines after hydration            | Cart page/drawer shopping prompt; checkout empty prompt if manually opened | Browse/add products                |
| Cart populated        | Valid bag snapshots                      | Lines, personalization, quantity/remove controls, summary                  | Edit/open checkout                 |
| Checkout closed       | activeModal != checkout                  | Inert/hidden/noninteractive modal retained in DOM                          | Set activeModal checkout           |
| Checkout ready        | Open, lines, no result/busy              | Editable form, estimate, Place Order                                       | Submit/close                       |
| Validation failed     | Invalid RHF/Zod values                   | Inline field errors plus highlighted-fields alert                          | Edit/re-submit                     |
| Catalog verification  | Valid submit, before preparation returns | Disabled form/X/submit, spinner Placing Order...                           | Verified result or alert           |
| Images uploading      | Local images pending                     | Spinner and Uploading images (completed/total)...                          | Uploads settle                     |
| Saving retry/cart     | Preparation done before POST             | Same generic processing UI; no separate storage loader                     | Durable write or alert             |
| Order POST pending    | Awaiting create                          | Placing Order..., close blocked                                            | Response/error                     |
| Submission failed     | Preparation/storage/API failure          | Single alert; form/bag stay visible; controls re-enable                    | Manual retry/close/edit            |
| Success               | Local result nonnull                     | Confirmation, returned number, total, payment; no form                     | Continue shopping/X/Escape/overlay |
| Profile loading/error | Separate profile query/auth              | Spinner or generic retry card                                              | Query success/auth redirect        |

Failure is not a full-page failed-order route and there is no standalone Retry button in checkout. The same Place Order button performs retry. No screenshot artifact for order UI was found in the inspected source/public tree; the browser harness contains UI assertions, not screenshot references. Avoid presenting stock empty-cart assets as actual rendered checkout screenshots: cart empty states use icons in the current components.

## 19. Order success screen

Success is a private function inside CheckoutModal, selected when result exists **before** the empty-cart check. It receives the unwrapped create result and close callback.

| Element                   | Source/behavior                                                                                       |
| ------------------------- | ----------------------------------------------------------------------------------------------------- |
| Green check               | Check icon in success-colored circular background                                                     |
| Order confirmed           | Static label, not derived from returned order.status                                                  |
| Thank you for your order. | Static display heading                                                                                |
| Order number              | `order.orderNumber`                                                                                   |
| Total                     | `money.format(order.pricing.grandTotal / 100)`                                                        |
| Payment                   | cod → Cash on Delivery; every other method → Partial Cash on Delivery, followed by raw payment.status |
| Continue shopping         | Link to `/products`, calls close first                                                                |
| Header X/overlay/Escape   | Shared modal close behavior; clears local result                                                      |

No timeline, shipping/billing summary, item list, downloadable receipt, copy-token button, tracking link, profile CTA, or order-history link is rendered. The static confirmed label can accompany a response status such as pending; do not interpret it as a frontend status transition to confirmed.

The broad non-cod payment label would mislabel an unexpected UPI response; UPI is currently not selectable. Total formatting assumes backend grandTotal is in paise, directly observable from divide-by-100. No currency selector affects it.

Raw token is saved before cart reconciliation and never shown. Form/draft/key cleanup occurs before/around setting result as described in section 4. Result is not persisted. Closing or reloading removes the ability to view this result again without a new request; there is no retrieval feature to reopen the confirmation.

## 20. Order history

**Not implemented.** There is no orders page, no service GET, no query key for orders, no order Redux collection, and no list component. `src/features/orders/index.ts` contains only:

```ts
export {};
```

ProfileView displays customer name/phone and shopping/logout controls, not orders. UserMenu points to auth/profile, not orders.

| Requested history concern | Current code                                 |
| ------------------------- | -------------------------------------------- |
| Fetching/order identity   | None                                         |
| Pagination/page size      | None; catalog pagination is unrelated        |
| Sorting/filtering/search  | None                                         |
| History empty state       | None; bag empty is not history empty         |
| Error/refetch behavior    | None for orders; profile has its own retry   |
| Loading skeletons         | None for orders                              |
| Guest history recovery    | None despite saved token                     |
| API flow                  | No implemented order list request to diagram |

Implementing history requires verified backend retrieval contracts, authorization/token semantics, response units, and route decisions. Those choices are not silently inferred here. Existing order response types can inform rendering but are not evidence of a working history API.

## 21. Order details page

**Not implemented.** No `/orders/[id]`, `/orders/[orderNumber]`, dynamic order params, or order data loader exists. The only order result displayed is the immediate create result inside checkout.

The OrderResponse type already includes shipping, billing, items, pricing, status, timeline, createdAt/updatedAt, but no current details component consumes them. There are no detail-page loading, missing-token, missing-order, address, item, status-badge, price-breakdown, or cancellation sections to document as implemented.

Do not confuse `/products/[slug]` (implemented product detail) with order details. Its server loader/cache and not-found/error/loading files load catalog content, not an order.

## 22. Status timeline UI

### Available status types, absent rendering

Actual OrderStatus union:

```ts
export type OrderStatus =
  | "pending"
  | "confirmed"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "failed"
  | "returned"
  | "refunded";
```

**Processing is not in this union.** A spinner label Placing Order... is frontend request-processing UI, not an order status. PaymentStatus separately includes pending/paid/failed/refunded.

| Status            | Declared? | Current order-status visual indicator                             |
| ----------------- | --------- | ----------------------------------------------------------------- |
| pending           | Yes       | None; payment pending may appear as raw text independently        |
| confirmed         | Yes       | No status-dependent UI; static success label uses these words     |
| processing        | No        | None                                                              |
| shipped           | Yes       | None                                                              |
| delivered         | Yes       | None                                                              |
| cancelled         | Yes       | None                                                              |
| failed            | Yes       | None; submit alert is not rendering persisted failed order status |
| returned/refunded | Yes       | None                                                              |

Timeline arrays are typed `{status: OrderStatus, timestamp: string}[]` only. There are no connectors, step circles, timestamps, completion marks, cancellation branches, status colors, sorting rules, or timeline component. The union alone does not define legal backend status transitions.

## 23. Customization display

### End-to-end data phases

```mermaid
flowchart LR
    FILE[Selected File] --> READ[FileReader data URL]
    READ --> DRAFT[Per-product draft]
    DRAFT --> BAG[Cart customization.images]
    BAG --> PREVIEW[Object URL owned by each preview]
    BAG --> UP[Checkout Firebase upload]
    UP --> URL[Firebase HTTPS download URL]
    URL --> BAG
    URL --> API[Order item customization.images]
    PREVIEW --> REVOKE[Revoke on source change/unmount]
```

Object URLs are display resources only. Revoking them does not erase the persisted image source or delete the Firebase object.

### Text, Spotify, and images

Text displays as Message with `whitespace-pre-wrap` in bag/summary. Request preparation trims it and omits empty text. PDP textarea has 250-character limit; normalization/helper does not reapply that limit to every tampered/legacy stored value. Backend must validate its contract independently.

Spotify display is plain wrapped text (`break-all`), not a clickable anchor, Spotify player, QR preview, or embed. Validation accepts HTTPS open.spotify.com track/playlist paths with alphanumeric IDs and optional slash/query suffix. Albums/artists and Spotify short links are not accepted by that regex. Empty link is allowed and omitted.

Image thumbnails are 96px in PDP, 64px in cart, 48px in checkout; CustomizationImage advertises sizes 96px in all these contexts. No image modal/zoom/download action exists. PDP lets users remove local draft images; bag/checkout previews are read-only.

### Preparation validation and upload behavior

Before any uploads, all lines are checked against fresh products:

| Check                                                                               | Failure behavior                                                        |
| ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| 1–100 lines                                                                         | CustomizationUploadError; no catalog/upload/order POST beyond check     |
| Cart ID equals public productId or `_id`; canonical `_id` is 24 hex; available true | Remove/re-add message                                                   |
| Integer quantity 1–100                                                              | Quantity-specific message                                               |
| SKU corresponds to active fresh variant, when SKU/variants exist                    | Re-add available option if not found                                    |
| Any variant exists/selected                                                         | Even valid variant blocked because Order contract requires variantId    |
| Snapshot price equals fresh product.pricing                                         | Remove/re-add changed-price message                                     |
| Presence of customization property permitted by current capability                  | Changed-options message, even if unsupported field is empty but defined |
| Nonempty Spotify URL passes regex                                                   | Re-add with valid song/playlist message                                 |

Recognized already-uploaded images must be HTTPS with hostname exactly `firebasestorage.googleapis.com` or `storage.googleapis.com`. Recognition does not validate bucket/path/ownership/expiry. Other HTTP(S) saved images may render but are treated as upload candidates; upload helper only accepts supported data URLs, so legacy external URLs can fail checkout.

Products are processed sequentially for uploads; images within one product run in parallel using Promise.allSettled. The count is number of local/unrecognized images, not bytes or all images. Each success calls onUploaded, then increments completed count. Already-uploaded URLs bypass both upload and increment. One failed sibling does not prevent completed siblings from being persisted; the helper waits for allSettled and then throws the first rejected result found.

Actual object path format:

```ts
`custom_images/${tempOrderId}/${encodeURIComponent(key)}-${index}.${extension}`;
```

The `tempOrderId` is the modal's upload-session UUID, key is product/SKU composite identity, and extension is derived from data-image prefix. No returned order number participates because order has not yet been created.

Firebase helper rejects missing bucket, unsupported source, or blob size over 20MiB. It sets maximum upload retry time 60s and operation retry time 30s, and adds a 90s whole-operation timeout including download URL resolution. Timeout cancels the upload task and rejects. No uploaded-object cleanup/delete helper exists: failed/abandoned checkout can leave uploaded files.

## 24. Responsive design

The order UI uses unprefixed mobile styles with `sm`/`lg` overrides. No custom breakpoint override is declared in theme.css; bundled Tailwind defaults provide sm 40rem, lg 64rem, and the supporting product layout uses xl 80rem. Header's matchMedia explicitly uses 64rem independently of CSS.

| Surface          | Small/mobile                             | sm ≥40rem                                   | lg ≥64rem                                              |
| ---------------- | ---------------------------------------- | ------------------------------------------- | ------------------------------------------------------ |
| Checkout dialog  | Full viewport, square edges              | Inset 1rem, centered max-w-6xl, rounded-2xl | Vertical inset 2rem                                    |
| Checkout form    | Flex column                              | Still flex column                           | Grid main:summary ≈1.45fr:0.8fr with min summary 20rem |
| Address grid     | One column                               | Two columns; address lines span two         | Same field grid inside main column                     |
| Payment cards    | One column                               | Two columns                                 | Same                                                   |
| Form padding     | px4/py5/pb32                             | px6                                         | pb8                                                    |
| Checkout summary | Top border, p4, safe-area bottom padding | Same general structure                      | Left border, no top border, p6                         |
| Cart page        | Stacked line list/summary                | Increased heading/padding/image             | Items + 22rem summary, sticky top28                    |
| Cart drawer      | Full width up to max-w-md                | Same capped panel                           | Same                                                   |
| Product CTA      | Fixed bottom control                     | Fixed CTA hidden; desktop add button shown  | ProductInfo sticky                                     |

```text
Mobile checkout                   Desktop checkout
┌──────────────────────┐          ┌───────────────────────────────────────┐
│ Checkout / close     │          │ Checkout / close                      │
├──────────────────────┤          ├────────────────────────┬──────────────┤
│ Scrollable fields    │          │ Scrollable fields      │ Summary      │
│ Billing / payment    │          │ Contact / billing      │ Item previews│
├──────────────────────┤          │ Payment / error        │ Estimate     │
│ Summary / submit     │          │                        │ Place Order  │
└──────────────────────┘          └────────────────────────┴──────────────┘
```

Checkout item list is capped at `max-h-56` and scrolls. Both summary and main fieldset can scroll; `min-h-0/min-w-0` prevent flex/grid children from forcing modal overflow. The summary footer is not fixed with bottom positioning. Test real mobile keyboards and short landscape viewports: full-screen container uses inset positioning, not explicit visualViewport logic or keyboard-detection code.

Typography uses display serif for headings and sans for controls/body, with muted labels/metadata. Buttons span width in summaries/success. Safe-area CSS exists on summary and sticky product CTA, not a full device-specific JS behavior.

No order cards exist, so there is no responsive OrderCard grid or timeline collapse. Reduced-motion OS media preference shortens transitions globally; Redux preferences.reducedMotion does not control checkout animation.

## 25. Styling

### Tailwind v4 and semantic theme

`src/app/globals.css` imports `tailwindcss` and `theme.css`. `postcss.config.mjs` configures `@tailwindcss/postcss`. The theme uses CSS primitives plus `@theme inline` semantic mappings, not an order-specific Sass stylesheet or Checkout.module.css.

| Token/pattern                                   | Role                                              |
| ----------------------------------------------- | ------------------------------------------------- |
| primary / primary-foreground                    | Brand-red submit/button/accent pairing            |
| surface / muted / foreground / muted-foreground | Dialog background, estimate panel, text hierarchy |
| border / input / ring                           | Section/field borders and focus visibility        |
| success / danger                                | Confirmation check and submit/field alerts        |
| shadow-modal / radius tokens                    | Dialog elevation and rounded desktop treatment    |
| font-display / font-sans                        | Serif headings and sans body                      |
| space-container / space-card                    | Fluid page/card padding via clamp                 |

Dark palette exists under `.dark`; `@custom-variant dark` is declared. Checkout consumes semantic tokens, so an applied dark class affects it. The module itself does not install a theme toggle or synchronize Redux theme with the DOM.

### Important class combinations

| Class combination                                           | Why it matters in current implementation                   |
| ----------------------------------------------------------- | ---------------------------------------------------------- |
| `fixed inset-0 z-[90]`                                      | Global full-screen modal layer above drawer/header/CTA     |
| `pointer-events-none` + inert + aria-hidden                 | Closed mounted modal does not interact or expose content   |
| `transition duration-200` + translate/opacity branches      | Retained mount supports opening/closing animation          |
| `min-h-0 min-w-0 overflow-y-auto`                           | Scrollable fieldset fits constrained parent                |
| `lg:grid-cols-[minmax(0,1.45fr)_minmax(20rem,0.8fr)]`       | Desktop form/summary allocation                            |
| `input-base min-h-11`                                       | Consistent styled input/44px minimum height                |
| `button-base ... w-full rounded-full`                       | Shared motion/disabled behavior with summary pill controls |
| `has-[:checked]:border-primary has-[:checked]:bg-primary/5` | Radio-card selected presentation without separate state    |
| `border-danger/30 bg-danger/5 text-danger`                  | Submit failure alert                                       |
| `whitespace-pre-wrap` / `break-all`                         | Preserve personalization text and avoid long-URL overflow  |
| `tabular-nums`                                              | Price/quantity alignment                                   |

Global utilities define card/button/input/center patterns; order code uses native elements with these classes. The shared Button component is available but not imported into the order flow. Global focus-visible outline and input focus ring handle focus; required/errors have accessible labels. Reduced motion, forced-colors focus, and minimum 20rem page width are defined globally.

No screenshot-specific CSS, CSS-in-JS modal library, animation package, or custom order theme system is present. Semantic token use is an existing reusable convention, not a promise that all unrelated policy pages are token-only.

## 26. Error handling

### Source-to-UI mapping

| Failure                                                                            | Detection/location                   | UI behavior / persisted effects                                                            |
| ---------------------------------------------------------------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------ |
| Required/format address invalid                                                    | Zod resolver                         | Field errors and generic highlighted-fields alert; no side-effect pipeline                 |
| Hidden billing with same=true                                                      | Exempt through discriminated union   | Does not block; no hidden billing schema errors                                            |
| Empty cart on valid callback                                                       | Modal guard                          | Empty-cart submit text; normal empty branch generally already renders                      |
| Rapid duplicate submission                                                         | inFlight ref                         | Silent return; no second pipeline/POST                                                     |
| Too many lines/invalid quantity                                                    | prepareOrderItems                    | Custom message; no order POST                                                              |
| Product unavailable/ID mismatch/stale price                                        | Fresh catalog helper                 | Remove/re-add message; bag retained                                                        |
| Variant cannot map to variantId                                                    | Helper                               | Explicit cannot-safely-submit message; support advised; bag retained                       |
| Customization capability changed                                                   | Helper                               | Changed-options message; re-add needed                                                     |
| Invalid saved Spotify                                                              | Helper                               | Re-add valid URL message                                                                   |
| Image size/type/read error on PDP                                                  | CustomizationInputs                  | Inline image error; no checkout upload                                                     |
| Image storage quota on PDP/cart add                                                | Draft/pre-save helpers               | Toast; cart add rejected on pre-save failure                                               |
| Firebase missing bucket/source/timeout/permissions                                 | Upload helper wrapped by preparation | Image-specific alert; successes retained, no order POST                                    |
| New retry key cannot persist                                                       | Submission helper                    | Specific enable-browser-storage message; no POST                                           |
| Explicit cart save after uploads fails                                             | Modal wraps write error              | Storage-specific alert; no POST                                                            |
| Background cart save fails                                                         | StoreProvider                        | Toast id cart-storage; in-memory edit still exists                                         |
| Order-token read failure                                                           | Token get                            | Omit header; no direct UI warning                                                          |
| Returned-token write failure                                                       | Token set                            | Swallowed; success still shown                                                             |
| Missing/expired/invalid order identity accepted by request but rejected by backend | HTTP 401/403                         | Session-verification alert; no token clear/logout                                          |
| Retry metadata/draft cleanup storage failure                                       | Helpers                              | Generally swallowed; confirmed create not intentionally converted to error for key cleanup |
| Unknown thrown value/non-ApiError                                                  | Modal errorMessage                   | Generic could-not-place/try-again message                                                  |

### HTTP-aware messages

| ApiError condition                                                      | Modal mapping                                                                          |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| 409 + code IDEMPOTENCY_CONFLICT or message contains `different request` | This retry no longer matches the original order. Review your details and submit again. |
| Other 409                                                               | Conflict message; cart unchanged                                                       |
| 429                                                                     | Too many attempts; wait and retry; no timer/backoff UI                                 |
| 401 or 403                                                              | Order session could not be verified; retry or support                                  |
| 404, 422, 400                                                           | Backend parsed error message                                                           |
| Undefined/falsy status                                                  | Could not reach order service; retry; details/cart-safe wording                        |
| ≥500                                                                    | Service temporarily unavailable; cart-safe wording                                     |
| Other HTTP status                                                       | Parsed error message                                                                   |

This mapper is also used for catalog failures in the preparation pipeline. Its text can therefore say order service when the failing URL is a product verification endpoint. Inspect network URL rather than deriving the failed call solely from alert wording.

The mapper does not use isCanceled or details for field-level rendering, does not show a stack, and does not log payload. Axios 401 handler is a no-op. No error boundary scoped to the modal or runtime response-schema guard exists. A malformed success body can throw during cleanup/rendering; TypeScript does not prevent that. Post-create local failures can make the outcome ambiguous, so check backend acceptance before resubmitting.

### Recovery semantics

Submit catches errors and `finally` releases inFlight/busy/uploadLabel. RHF releases its async submission state when callback settles. Form values are retained on ordinary failure. A failed upload can still have successful sibling URL replacements persisted. Error copy saying unchanged/safe refers to preserving the purchase, not byte-identical cart images or guaranteed form restoration after reload.

## 27. Loading states

| Indicator                              | File                  | Trigger / disabling                                                                        |
| -------------------------------------- | --------------------- | ------------------------------------------------------------------------------------------ |
| Cart page large pulse block            | CartPage              | !hydrated; no cart UI before restore                                                       |
| Drawer pulse placeholder               | CartDrawer            | !hydrated                                                                                  |
| Hidden/appearing cart count badge      | CartButton            | Hydration and count condition                                                              |
| Preparing images... file-picker label  | CustomizationInputs   | FileReader work; parent onPreparingChange disables add                                     |
| Place Order spinner + Placing Order... | CheckoutModal Summary | isSubmitting or busy; covers verification/key/save/POST without dedicated step distinction |
| Uploading images (x/y)...              | Same                  | Nonuploaded image progress count while incomplete                                          |
| Disabled address/payment fieldset      | CheckoutModal         | busy                                                                                       |
| Disabled X/submit                      | CheckoutModal         | isSubmitting or busy                                                                       |
| Profile spinner with sr-only text      | ProfileView           | Auth/query pending; role status                                                            |
| Auth OTP/sign-in loading controls      | AuthForm              | Its own submitting/reCAPTCHA readiness; not checkout                                       |

No full-page order loader, order-history skeleton, details loader, checkout subtotal-fetch loader, lazy-import fallback UI, polling indicator, payment-gateway processing state, or retry countdown is implemented. Once the last image completes, uploadLabel clears, and the button reverts to generic Placing Order... for remaining operations.

Progress is number of completed image uploads, not per-byte Firebase progress. Busy can span multiple fresh product calls and many image operations; the 15s Axios timeout applies per HTTP request, while Firebase helper has separate bounds. There is no single global checkout deadline.

## 28. Local storage usage

### Actual application keys

| Key                                  | Owner and value                                                    | Lifetime/read/write/cleanup                                                                                                                                                                  |
| ------------------------------------ | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hhk-cart`                           | Cart storage; JSON `{version:2,items:CartItem[]}`                  | Provider hydrates/migrates/saves and watches cross-tab events; product add pre-saves; checkout explicitly pre-POST saves; success persists remaining/empty envelope rather than deleting key |
| `product-customization-${productId}` | Product draft JSON with selectedVariantSku,text,spotifyLink,images | ProductHero restores/writes; reset/removal/success cleanup remove no-longer-needed drafts and dispatch local clear event                                                                     |
| `hhk-order-submission`               | JSON `{fingerprint,key}`                                           | Final body hash/retry UUID; helper creates/reuses; success removes; failures/reload retain; one record only                                                                                  |
| `hhk-order-access-token`             | Raw token string                                                   | Create-response write; later create-service read; overwritten on new truthy token; no removal/expiry/account scope                                                                           |
| `hhk_auth_profile`                   | JSON UID/fullName/phoneNumber fallback                             | Auth verification writes; AuthProvider restores matching UID; logout clears; no checkout autofill                                                                                            |

No application key named `cart`, `orderAccessToken`, `pendingOrder`, order history array, checkout address draft, or last order number exists in this flow. `checkoutDraft` is Redux-only scaffolding; registered Redux does not equal browser persistence.

Firebase SDK owns its browser-local authentication persistence; the app requests that mode but does not define SDK-internal keys. Do not invent a manual `firebaseToken` key from the bearer header. Application does not store the Firebase ID token via order storage.

### Session-only test key

`tests/checkout-browser.mjs` uses sessionStorage `checkout-test-seeded` to avoid reseeding a disposable browser after reload. It is test machinery, not a guest token/checkout pending-order persistence feature. Production cart/order code uses localStorage, not sessionStorage.

### Failure handling differs intentionally by operation

Durability before an order is treated as essential: failure to save a new retry key or latest cart blocks POST. Draft/add failures surface toasts. Token and post-success retry-cleanup failures are swallowed rather than intentionally turning confirmed backend creation into failure. These policies appear directly in catch blocks/comments; the result can be a confirmed order whose last token was not saved.

Provider background save failures do not roll back an in-memory cart edit. It updates its previous reference even on failure, so an unchanged cart reference does not continuously retry persistence. A later changed array or explicit checkout write is needed for another save attempt.

### Migration and draft cleanup pitfalls

Legacy customization accepts `message`→text, `image`/`uploadedImage`→images, and deduplicates/filter-validates image sources. This is migration only; runtime inputs and API body use canonical fields. Stored old custom line IDs are not recognized as canonical identity; product/SKU merge still applies.

Provider clears drafts only after successful bag saves when a previously represented product ID disappears. Successful checkout also scans orphan draft keys against all remaining product IDs. Removing one variant retains the product draft if another line for that product remains. This is product-level cleanup, not line-ID-level cleanup.

## 29. Environment variables

| Variable                                   | Consumer                               | Purpose/default/behavior                                                                                                      |
| ------------------------------------------ | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_API_URL`                      | config/env.ts → api.ts                 | Required NestJS URL; trimmed, one trailing slash removed; missing throws during module setup; no URL schema/prefix validation |
| `NEXT_PUBLIC_API_TIMEOUT_MS`               | config/env.ts → api.ts                 | Positive finite number or 15000ms fallback                                                                                    |
| `NEXT_PUBLIC_FIREBASE_API_KEY`             | lib/firebase/client.ts                 | Firebase client initialization                                                                                                |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`         | same                                   | Firebase auth project/domain config                                                                                           |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID`          | same                                   | Firebase project                                                                                                              |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`      | same → storage.ts                      | Upload bucket; missing bucket produces specific checkout upload failure                                                       |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | client.ts                              | Firebase config field; no order-specific messaging code                                                                       |
| `NEXT_PUBLIC_FIREBASE_APP_ID`              | client.ts                              | Firebase app identity                                                                                                         |
| `NODE_ENV`                                 | API/provider/store/cart/draft/AuthForm | Development logs/devtools/debugs; does not select an order-specific API URL                                                   |

No separate NEXT_PUBLIC_ORDER_API_URL, order secret, payment-provider environment variable, or frontend MongoDB URL is consumed for this module. Firebase client config reads fields directly from process.env; API values go through env object.

Existing browser harness settings are `CHECKOUT_TEST_ORIGIN` (default `http://localhost:3001`) and `CHROME_DEBUG_ORIGIN` (default `http://localhost:9224`). These are Node test environment variables, not NEXT_PUBLIC browser configuration. No actual `.env` values are published in this document.

The public prefix is a client visibility boundary, not a way to protect secrets. Installed bundled Next.js docs describe public variables being included in the client bundle. After changing public configuration, ensure the running/built frontend actually uses the new values; inspect the resolved network URL. A configured base URL must already include any deployed API prefix because endpoint constants start at `/orders` and `/products`.

## 30. Cross-module dependencies

### Order-specific links

| Module                | Connection                                                                        | What is not implemented                                       |
| --------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Cart                  | Source snapshots, UI entry, image replacement, success reconciliation, durability | Server-side cart/order reservation                            |
| Products              | Catalog verification and MongoDB-shaped ID resolution                             | VariantId resolution, dynamic reprice UI                      |
| Product customization | Draft/media sources, Spotify validation, previews, cleanup                        | Lightbox/editor in checkout, uploaded-object deletion         |
| Profile               | Separate customer name/phone lookup and signed-in page                            | Autofill/address/history integration                          |
| Authentication        | Header label and optional Firebase bearer                                         | Login gate in checkout, account-scoped order-token storage    |
| Firebase Auth         | Current-user token, local session, phone sign-in                                  | Anonymous guest sign-in by order module                       |
| Firebase Storage      | Deferred image upload/download URLs                                               | Order POST through Storage; no SDK-rule deployment here       |
| Axios/API             | Central base/timeout/credentials/errors/auth                                      | Global envelope unwrap, order-specific automatic retries      |
| Redux/UI              | One active modal, cart/auth state                                                 | Persisted order collection/thunks                             |
| TanStack Query        | Catalog/app/profile infrastructure                                                | Order mutation/list caching or success invalidation           |
| Shared UI/styles      | Tokens, utilities, Next Image/Link, icons, toasts                                 | Imported shared Button usage in modal                         |
| User preferences      | Registered currency/language/reducedMotion scaffold                               | Order totals still fixed INR, no preference-driven animations |

```mermaid
flowchart TD
    PRODUCT[ProductHero / ProductInfo] --> CART[Cart actions and snapshots]
    DRAFT[Product draft storage] <--> PRODUCT
    CART <--> PERSIST[StoreProvider / hhk-cart]
    CART --> ENTRY[CartPage / CartDrawer / CartSummary]
    ENTRY --> UI[ui.activeModal]
    UI --> CHECK[CheckoutModal]
    CART --> CHECK
    CHECK --> PREP[Fresh product checks + uploads]
    CHECK --> ORDER[Order API service]
    AUTH[AuthProvider / Firebase Auth] --> BEARER[Axios bearer interceptor]
    BEARER --> ORDER
    AUTH --> LABEL[Checkout auth-status label]
    PROFILE[ProfileView] --> CUSTOMER[Customer API service]
    ORDER --> API[Shared Axios instance]
    CUSTOMER --> API
    CHECK --> CLEAN[Draft and bag cleanup]
    CLEAN --> DRAFT
    CLEAN --> CART
```

Cross-module policy content under `src/app/policies/` mentions email confirmations, tracking, cancellation, payment, delivery, or returns. It is static copy, not proof that the frontend implements those APIs. For example shipping policy tells customers to contact phone/email; it does not dispatch a cancellation request. FAQ's estimated shipping wording does not correspond to a live shipping estimator in checkout.

## 31. Performance optimizations

Only existing mechanisms are listed; no proposed optimization is described as implemented.

| Mechanism                              | Where                               | Effect and limit                                                                                            |
| -------------------------------------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Dynamic checkout chunk, ssr false      | app-providers.tsx                   | Separates browser-heavy modal from server rendering; mounted unconditionally, not deferred until first open |
| Lazy Firebase auth import              | api.ts                              | Auth helper loaded when browser request needs it; still attempted for guest browser requests                |
| Lazy Firebase Storage import           | checkout-customization.ts           | Storage helper loaded only when at least one image needs uploading                                          |
| Deduplicated parallel product calls    | prepareOrderItems                   | One fresh request per unique slug per attempt via Set/Promise.all; no cached reuse between attempts         |
| Parallel image operations per item     | same                                | Images upload concurrently; items sequential; no global concurrency cap                                     |
| Already-uploaded URL reuse             | same                                | Skips duplicate uploads on API/partial-upload retry; exact hostname recognition only                        |
| Promise.allSettled                     | same                                | Saves successful sibling results before surfacing failure; correctness/recovery as well as efficiency       |
| Memoized cart derived selectors        | cart-selectors.ts                   | Recomputes count/subtotal/empty only when items selector changes                                            |
| Cart array-reference persistence check | StoreProvider                       | Unrelated Redux updates do not rewrite bag; synchronous writes still occur for each changed array           |
| Lazy store/query client factories      | providers                           | One per mounted provider instead of creation every render                                                   |
| Auth callbacks/context memoization     | AuthProvider                        | Stable callbacks and memoized provider value                                                                |
| Small rating-label useMemo             | ProductInfo                         | Reuses formatted string until rating/review count changes                                                   |
| Object URL preview ownership           | CustomizationImage                  | Reclaims browser resources on source change/unmount; source data remains stored                             |
| Next Image fill/sizes                  | CartLineItem/Summary/product images | Existing image sizing/optimization path; customization previews explicitly unoptimized                      |
| React cache server product loader      | products/[slug]/product-data.ts     | Memoizes getProduct server calls in React context; not order preparation caching                            |
| Query cache                            | QueryProvider/product/profile       | 60s stale, 5min gc, reconnect refetch; order POST and direct verification not managed by it                 |
| Responsive dynamic header              | Header                              | Selects mobile or desktop branch with matchMedia                                                            |

No React.memo on order components, order request caching, optimistic order creation, debounced persistence, form-step chunk loading, service-worker queue, image compression, or background order polling is present. Full base64 images can make Redux snapshots/localStorage writes expensive and exceed quotas well below the 20MiB per-file upload cap. Fresh checks intentionally do not use the available useProduct query cache in this implementation.

## 32. Debugging guide

### Safe first checks

Inspect browser Console/Network/Application tabs and Redux DevTools in a development build. Preserve request timing, URL, HTTP status, and sanitized body differences, but redact Firebase bearers, order tokens, image download tokens, names/phones/addresses, and raw image data. Record whether failure happened before catalog verification, during upload, before POST durability, after POST, or during cleanup.

Do not place real orders or use a real customer browser to run the fixture browser harness. Do not delete a retry key merely to make a button work after an uncertain response; first determine whether the backend already accepted that key/request.

### Troubleshooting matrix

| Symptom                                           | Possible source-derived cause                                                                                | Files to inspect                                                              | Check / fix direction                                                                                                                                             |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Checkout button does nothing                      | activeModal not checkout; provider/modal chunk/config exception; empty bag branch; unrelated overlay         | CartSummary, ui-slice, app-providers, env.ts, CheckoutModal                   | Confirm Redux action/state and open root aria-hidden; inspect chunk/initialization errors; restore provider/import/config wiring                                  |
| Place Order produces no POST                      | Schema invalid; fresh product rejection; variant blocker; upload/key/cart write failure; existing lock       | CheckoutModal, checkout-customization, order-submission.storage, cart-storage | Read field/submit alerts and network stage; correct data, refresh bag snapshots, resolve durability/upload configuration; variant requires verified contract work |
| Shipping valid but separate billing blocks        | Unchecked same-as-shipping exposes second required address                                                   | CheckoutModal schema/AddressFields                                            | Complete billing or recheck checkbox; keep discriminated union when refactoring                                                                                   |
| Signed-in fields are blank                        | Expected: no auth/profile autofill implemented                                                               | CheckoutModal defaults, AuthProvider, ProfileView                             | Do not debug this as failed customer GET; new autofill needs explicit integration/privacy/reset semantics                                                         |
| Phone accepted in login but checkout rejects it   | Login normalizes Indian digits; checkout expects plus-country-code string                                    | AuthForm, CheckoutModal phone schema                                          | Supply +91… in checkout or deliberately add validated normalization; do not assume schemas match                                                                  |
| Email unexpectedly invalid                        | Email is validated without trim                                                                              | optionalEmail, cleanAddress                                                   | Remove whitespace; if changing behavior, move normalization into validated schema consistently                                                                    |
| Product remove/re-add message                     | Snapshot ID/price/availability/capability no longer matches fresh record                                     | cart-item, cart-storage, prepareOrderItems, product service                   | Compare fresh product fields to saved line; remove/re-add from current catalog after checking no uncertain order acceptance                                       |
| Variant shows correctly but cannot order          | SKU exists, public ProductVariant has no ID, request expects variantId                                       | types/product.ts, types/order.ts, checkout-customization                      | This is explicit safety block; obtain backend-supported ID mapping before changing it, never silently drop SKU                                                    |
| Different personalized copies collapse            | Identity is productId::variantSku, latest personalization wins                                               | cart-slice getCartItemKey/addItem, cart-storage duplicate merge               | Expected current behavior; independent lines require coordinated identity/action/storage migration, not only UI keys                                              |
| Cart badge/total mismatch                         | Badge sums quantities; total uses selected price and paise rounding; hydration pending                       | CartButton, cart-selectors, cart-item, StoreProvider                          | Compare count versus line count and price units; inspect normalized snapshots and hydration                                                                       |
| Success total 100× wrong                          | Backend amount unit mismatch with grandTotal/100                                                             | Success function, types/order.ts, backend contract                            | Verify real amount units before changing conversion; cart prices already rupees                                                                                   |
| Repeated order after retry                        | Body changed/new key; single record overwritten; storage cleanup/race; backend enforcement absent            | Submission helper, modal, service                                             | Compare fingerprint/UUID and sanitized finalized bodies; check server accepted keys; do not blindly reset storage                                                 |
| API retry reuploads images                        | Cart URL replacement not durable; reload before save; source host not recognized                             | onUploaded callback, StoreProvider, explicit write, isUploadedImage           | Confirm hhk-cart holds recognized HTTPS URLs; resolve save errors/unsupported legacy sources                                                                      |
| Image upload denied                               | Bucket rules reject guest/user path; bucket config or Firebase session wrong                                 | firebase/client.ts, storage.ts, helper path                                   | Check upload stage and sanitized Firebase code; have backend/storage owner verify deployed rules for custom_images path                                           |
| Image preview works but checkout rejects source   | Saved external HTTP(S) image passes migration/display but upload requires base64 or recognized Firebase host | normalizeCustomization, isUploadedImage, storage.ts                           | Re-select image from file or verify a contract-supported remote source; do not bypass validation blindly                                                          |
| Browser storage quota exceeded                    | Base64 cart/drafts exceed quota even for files under 20MiB                                                   | customization storage, cart-storage, product pre-save                         | Choose smaller files/free scoped storage; UI should retain visible errors; file limit is not localStorage capacity                                                |
| Missing token after success                       | Response lacks/falsy token; localStorage write silently failed; origin differs                               | order-access-token.storage, modal response handling                           | Inspect sanitized response presence and correct origin/storage policy; success view alone does not prove persistence                                              |
| Token persists after Logout                       | Current logout clears auth profile only                                                                      | AuthProvider.logout, order token helper                                       | Expected current code; clearing/scoping order token requires a deliberate account/guest recovery decision                                                         |
| 401/403 repeats                                   | Saved order token rejected or Firebase token unavailable/invalid; no recovery interceptor                    | api.ts, firebase/auth.ts, token storage, modal mapper                         | Inspect which identity headers were present without exposing them; verify backend identity rules; no automatic logout/refresh occurs                              |
| API URL fails or duplicated/missing prefix        | Missing env; no URL validation; deployed prefix omitted; stale public build config                           | env.ts, api.ts, endpoints.ts                                                  | Verify actual browser request URI and configured backend prefix; rebuild/restart as appropriate                                                                   |
| POST never leaves preflight                       | Credential/custom header CORS rejection                                                                      | api.ts/service; deployed backend CORS                                         | Inspect OPTIONS response and allowed origin/headers/credentials; frontend cannot fix server CORS by hiding custom headers                                         |
| Mobile popup clipped or CTA inaccessible          | Multiple scroll areas, keyboard viewport, safe-area/layout constraints                                       | Modal fieldset/Summary classes, globals.css                                   | Test short screen/landscape/keyboard; inspect computed heights/min-height and scroll owners; no JS keyboard adaptation exists                                     |
| Body remains scroll locked                        | Missing effect cleanup, modal identity overwritten, overlapping scroll-lock effects                          | CheckoutModal and CartDrawer effects, ui-slice                                | Trace activeModal/effect cleanup and previous inline overflow; use coordinated lock ownership if altering modal system                                            |
| Orders page not loading/404                       | No such route exists                                                                                         | app tree, features/orders/index.ts, order service                             | Not a fetch bug; history/details require new verified implementation                                                                                              |
| Confirmed order shows failed UI or missing fields | Malformed response or local error after POST; no runtime response validation                                 | orderService unwrap, modal cleanup/Success                                    | Confirm backend acceptance before retry; inspect required rendered fields and cleanup exception                                                                   |

### Existing tests and verified result

Run the existing deterministic suite from the client directory:

```powershell
node --test tests/checkout-regression.cjs
```

**Result for this documentation pass: 7 tests passed, 0 failed.** The first sandboxed attempt failed because Node could not spawn a test child (`spawn EPERM`); the approved rerun completed successfully. No application code was changed to make tests pass.

Coverage is actual-module execution with the installed TypeScript compiler and Node test runner, using targeted stubs:

| Existing test                 | Evidence / limitations                                                                |
| ----------------------------- | ------------------------------------------------------------------------------------- |
| Legacy cart/draft migration   | Preserves text/images and canonical shape                                             |
| Same variant merge            | One product/SKU line, quantity accumulation, latest personalization                   |
| Partial upload failure/retry  | Successful siblings retained; only failed sources retry; canonical customization keys |
| Order service headers         | Existing guest token and supplied UUID passed to shared client                        |
| Eight capability combinations | Enabled optional text/images/Spotify inputs only                                      |
| Firebase Authorization        | Real API interceptor with fake ID token/adapter adds bearer                           |
| Ordinary product order item   | Public cart ID resolves to MongoDB-shaped `_id`; customization omitted                |

This suite does not exercise real backend writes, live bucket rules, all response shapes, multi-tab races, full focus behavior, or variant checkout success. Direct schema behavior is additionally covered by the browser harness, not the seven Node tests.

### Existing browser harness

```powershell
node tests/checkout-browser.mjs
```

Prerequisites: running frontend and **disposable** Chrome with remote debugging API; defaults frontend localhost:3001 and debugger localhost:9224. `CHECKOUT_TEST_ORIGIN` / `CHROME_DEBUG_ORIGIN` override those settings. The script opens/closes its own target tab, seeds browser storage, intercepts product/order/Firebase writes, and checks refresh persistence, object URL previews, form/billing validation, upload failure, durable returned URLs, order failure/retry, rapid submit locking, matching UUID/body, token save, bag/draft/key cleanup, and preview revocation.

The harness was inspected but **not run during this documentation pass**. No disposable debugging browser was started and no live order or Firebase permission verification was performed. Harness HTTP interception is not evidence that a production bucket permits guests or that NestJS enforces idempotency.

### Stale documentation and comments

`docs/checkout-customization-audit.md` contains historical decisions that conflict with current source. It describes stable IDs separating personalized copies, an `order_customizations/...` upload directory, SKU fallback in requests, and stronger clearing behavior. Current source/tests instead use product/SKU merge, `custom_images/...`, an explicit variant blocker, and snapshot-sensitive `completeCheckout`. Use that audit as historical context, not a current contract.

Other stale/scaffold artifacts: empty orders barrel, unused ProductCardCartButton, unconsumed checkout draft update/hook, CartButton sidebar comment in ProductInfo, empty unauthorized handler despite auth implementation, and the separate API error type with `errorCode` not parsed by transport. Their presence does not add missing features.

### Modification checkpoints

When extending this module, preserve and test the relevant invariants rather than assuming current code covers the new case:

- New request fields affect serialized fingerprints; test unchanged retries and edits/reloads.
- New cart identity affects merge, storage migration, image callback keys, quantity selectors, React keys, and success reconciliation together.
- New payment method requires schema, radio UI, backend contract, payment interaction, and success labels; changing the type alone is insufficient.
- Variant support needs canonical variant-ID resolution and tested payload accuracy; do not remove the safety block without that contract.
- Autofill needs explicit precedence between browser values, authenticated profile, user edits, and close/reload reset behavior.
- Token account-scoping changes guest recovery/logout expectations; current last-token behavior is not a safe implicit specification for history.
- History/details require new verified retrieval APIs; response types alone do not authorize guessed endpoints/status transitions.

These are development implications of the existing coupling, not features added by this documentation task.

## 33. Complete request lifecycle

### Concrete fixture-based walkthrough

Consider the existing fixture `Test custom gift`, public ID `checkout-test-product`, canonical product `_id` `507f1f77bcf86cd799439011`, price ₹100, quantity one, no variants, all personalization capabilities enabled.

1. **Before checkout:** bag contains a snapshot with text Happy Birthday, one supported PNG data URL, and Spotify track link. Provider restore normalizes it into Redux and persists v2. Per-product draft is independently persisted. Cart preview creates its own object URL, but no Firebase upload occurs.
2. **Open:** CartSummary writes `ui.activeModal="checkout"`; modal root becomes interactive, cart drawer closes by identity, body scroll locks, close button gets focus.
3. **Form:** user fills Test Buyer, +919876543210, Test address, Delhi/Delhi, 110001, IN. Blank optional email/line2/landmark are allowed. billingSame true means hidden billing does not block. Invalid first attempt would return before product/upload/order calls.
4. **Lock/verify:** valid callback sets inFlight/busy, copies submitted cart, creates upload session. Fresh catalog lookup confirms public ID corresponds to canonical `_id`, price 100, available and capabilities unchanged, no variants.
5. **Upload:** PNG data becomes blob; SDK uploads under `custom_images/{upload-session}/{encoded product:: key}-0.png`, then resolves download URL. Callback replaces source in copied purchased snapshot and Redux. Provider saves updated bag.
6. **Finalize:** cleanAddress removes blank optionals; customer copies shipping name/phone; no billing field sent. Prepared item has `_id`, quantity, text/images/Spotify; no price or SKU. Fingerprint hashes this complete body.
7. **Durability:** pending record saves/reuses UUID; latest bag with returned URL is explicitly saved before POST. A storage error stops here, preventing an unrepeatable create attempt.
8. **Transport:** create service reads previous guest token. Axios applies base/timeout/credentials/JSON and optional Firebase bearer. Browser handles CORS/preflight. No gateway or MongoDB call is made from frontend code.
9. **Response:** service returns inner create result. In the harness, the first order attempt is a 500: form/bag remain, returned image URL persists, pending key remains, controls unlock.
10. **Retry/reload:** harness reloads, manually refills same address, and resubmits rapidly. Local source is now recognized Firebase HTTPS, so no reupload; serialized body matches; UUID reused; ref lock allows one retry POST.
11. **Success:** harness response has TEST-ONLY, grandTotal 10000, cod/pending, saved-guest-token. Modal stores new token, subtracts unchanged purchased line, persists empty bag, clears orphan drafts/draft state, resets form, removes pending metadata/session, and displays ₹100 confirmation.
12. **Later:** Continue shopping closes result and navigates to products. Last token remains for later create calls, but there is no implemented order-history/tracking lookup. Backend persistence and deduplication remain outside verified frontend behavior.

### End-to-end sequence including failed response and recovery

```mermaid
sequenceDiagram
    actor Buyer
    participant Product as ProductInfo
    participant Redux as Redux cart / UI
    participant Local as localStorage
    participant Checkout as CheckoutModal + RHF
    participant Catalog as Product API
    participant Firebase as Firebase Storage / Auth
    participant Client as orderService + Axios
    participant Server as NestJS Order API
    Buyer->>Product: Add personalized non-variant product
    Product->>Local: Pre-save proposed cart
    Product->>Redux: addItem / activeModal cart
    Redux->>Local: Provider subscription saves cart
    Buyer->>Redux: Checkout
    Redux->>Checkout: activeModal checkout
    Checkout->>Checkout: Lock scrolling / focus / show form
    Buyer->>Checkout: Fill valid details and submit
    Checkout->>Checkout: Validate; synchronous inFlight lock
    Checkout->>Catalog: GET /products/slug
    Catalog-->>Checkout: Verify identity/availability/pricing/capabilities
    opt Images require upload
        Checkout->>Firebase: Upload supported local source
        Firebase-->>Checkout: Download URL
        Checkout->>Redux: replaceCustomizationImage
        Redux->>Local: Save updated URLs
    end
    Checkout->>Checkout: Build clean finalized payload
    Checkout->>Local: Hash body / persist UUID K
    Checkout->>Local: Explicitly save latest cart
    Checkout->>Client: createOrder(payload, K)
    Client->>Local: Read optional order token
    Client->>Firebase: Get optional current-user ID token
    Firebase-->>Client: Bearer or null
    Client->>Server: POST /orders with K and optional identity headers
    alt Error or lost response
        Server--xClient: Failure / no response
        Client-->>Checkout: ApiError
        Checkout-->>Buyer: Alert; keep bag/key/details; unlock
        Buyer->>Checkout: Retry unchanged body
        Checkout->>Catalog: Fresh verification again
        Catalog-->>Checkout: Same valid product
        Checkout->>Local: Reuse K; save latest bag
        Note over Checkout,Firebase: Uploaded URLs reused; no image upload needed
        Checkout->>Client: createOrder(same payload, K)
        Client->>Server: POST same body / same key
        Note over Server: Server deduplication required but not inspected
        Server-->>Client: OrderCreateResponse envelope
    else Immediate success
        Server-->>Client: OrderCreateResponse envelope
    end
    Client-->>Checkout: Inner order + accessToken
    Checkout->>Local: Store truthy raw order token
    Checkout->>Redux: completeCheckout matching snapshot / clear draft
    Redux->>Local: Persist remaining cart
    Checkout->>Local: Clear orphan product drafts / submission record
    Checkout->>Checkout: reset form / set result / clear session / unlock
    Checkout-->>Buyer: Success number, total, payment
    Buyer->>Checkout: Continue shopping
    Checkout->>Redux: activeModal null; clear local result
    Checkout-->>Buyer: Navigate /products
    Note over Buyer,Server: No frontend order history or tracking request exists
```

## 34. File-by-file reference

Paths below are relative to the client root. Used By distinguishes actual code consumers from mere export availability. A barrel does not render UI or execute its own API call. Direct Order code, cart/product inputs, session/profile support, runtime infrastructure, unused artifacts, and test/documentation support are identified separately so the table does not imply every catalog component is part of checkout.

### Direct checkout and Order contracts

| File                                                 | Purpose / renders                                                                     | Used By                                                                              |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `src/features/checkout/components/CheckoutModal.tsx` | Dialog/form, private section/address/payment/summary/success functions, orchestration | checkout/index.ts → AppProviders dynamic import                                      |
| `src/features/checkout/components/CheckoutField.tsx` | Registered labeled input and error paragraph                                          | CheckoutModal AddressFields                                                          |
| `src/features/checkout/checkout-customization.ts`    | Fresh product checks, upload preparation/errors, canonical item body                  | CheckoutModal                                                                        |
| `src/features/checkout/store/checkout-slice.ts`      | Draft scaffold reducer/actions/selector; no UI                                        | store/store.ts, checkout-hooks.ts, modal clear only                                  |
| `src/features/checkout/store/checkout-hooks.ts`      | Exported draft selector wrapper, no current consumer                                  | checkout/store/index.ts export                                                       |
| `src/features/checkout/store/index.ts`               | Hook/slice barrel                                                                     | checkout/index.ts                                                                    |
| `src/features/checkout/index.ts`                     | Draft/module and modal exports                                                        | AppProviders dynamic import; features/index.ts                                       |
| `src/features/orders/index.ts`                       | Empty export placeholder, no implementation                                           | features/index.ts export                                                             |
| `src/services/order/order.service.ts`                | One POST createOrder method                                                           | CheckoutModal through order barrel; regression test                                  |
| `src/services/order/order-access-token.storage.ts`   | Raw last-token get/set                                                                | order service, CheckoutModal through order barrel                                    |
| `src/services/order/order-submission.storage.ts`     | SHA-256/body UUID persistence/reuse/clear/error                                       | CheckoutModal direct import; not exported by order barrel                            |
| `src/services/order/index.ts`                        | Service/token exports                                                                 | CheckoutModal, services/index.ts                                                     |
| `src/types/order.ts`                                 | Request/response/address/item/pricing/payment/status types                            | types/index.ts; submission storage direct type; modal/service/helper via type barrel |

### Cart files

| File                                               | Purpose / renders                                                       | Used By                                                                    |
| -------------------------------------------------- | ----------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `src/app/cart/page.tsx`                            | Server route wrapper, metadata, CartPage                                | App Router `/cart`                                                         |
| `src/features/cart/components/CartPage.tsx`        | Hydration/empty/populated bag and clear control                         | cart route                                                                 |
| `src/features/cart/components/CartDrawer.tsx`      | Global animated sidebar/overlay/empty/loading states                    | AppProviders direct import                                                 |
| `src/features/cart/components/CartLineItem.tsx`    | Image/link/variant/personalization/quantity/remove/price                | CartPage, CartDrawer                                                       |
| `src/features/cart/components/CartSummary.tsx`     | Subtotal/Checkout/View bag UI                                           | CartPage, CartDrawer                                                       |
| `src/features/cart/store/cart-slice.ts`            | Identity, bounds, synchronous mutations, success reconciliation         | store registration, selectors/storage/helper/provider, feature exports     |
| `src/features/cart/store/cart-selectors.ts`        | Cart state/derived estimate/count/empty and selector factories          | cart components, CartButton, CheckoutModal, cart-hooks                     |
| `src/features/cart/store/cart-hooks.ts`            | Exported state/items wrapper hooks; currently not used by cart/checkout | cart/store/index.ts                                                        |
| `src/features/cart/store/cart-item.ts`             | Create snapshots, selected image/price/default variant                  | ProductInfo, unused card button, ProductCard, CartLineItem, Summary/helper |
| `src/features/cart/store/cart-storage.ts`          | V2 JSON read/write, validation/migration/duplicate merging              | StoreProvider, ProductInfo, unused card button, CheckoutModal; tests       |
| `src/features/cart/store/index.ts`                 | Slice/hooks/selectors/item exports (not storage)                        | cart/index.ts                                                              |
| `src/features/cart/index.ts`                       | Store APIs export only; components imported directly                    | ProductInfo, modal, CartButton, card components, features barrel           |
| `src/types/cart.ts`                                | Snapshot/variant/cart customization contracts                           | types/index.ts, product customization storage direct type                  |
| `src/components/layouts/CartButton/CartButton.tsx` | Count badge and `/cart` link, not drawer dispatch                       | DesktopHeader, MobileHeader                                                |

### Product and personalization input dependencies

| File                                                           | Purpose / renders                                                            | Used By                                                                                 |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `src/app/products/[slug]/page.tsx`                             | Server product detail wrapper and product components                         | App Router product detail; upstream order entry                                         |
| `src/app/products/[slug]/product-data.ts`                      | React-cache getProduct/unwrap                                                | Product detail page and metadata logic                                                  |
| `src/components/product/ProductGallery/ProductHero.tsx`        | Draft restoration/persistence and variant state                              | Product detail page via product barrel                                                  |
| `src/components/product/ProductGallery/ProductGallery.tsx`     | Memoized catalog/variant gallery, selection, swipe/thumb/arrow UI; no upload | ProductHero                                                                             |
| `src/components/product/ProductInfo/ProductInfo.tsx`           | Product content/customization/add handler/pre-save cart                      | ProductHero                                                                             |
| `src/components/product/VariantSelector/VariantSelector.tsx`   | SKU attribute/option selection with real selectable variants                 | ProductInfo                                                                             |
| `src/components/product/Customization/CustomizationInputs.tsx` | Controlled text/Spotify/file inputs, previews, async local reads             | ProductInfo; test static rendering                                                      |
| `src/components/product/Customization/CustomizationImage.tsx`  | Owned blob preview resource or remote image                                  | CustomizationInputs, CartLineItem, checkout Summary                                     |
| `src/components/product/Customization/Customization.tsx`       | Static customization capability/attribute table                              | Product detail page via product barrel                                                  |
| `src/components/product/StickyMobileCTA/StickyMobileCTA.tsx`   | Mobile fixed add/price control                                               | ProductInfo                                                                             |
| `src/components/product/Price/Price.tsx`                       | INR price text                                                               | ProductInfo, StickyMobileCTA                                                            |
| `src/components/product/Availability/Availability.tsx`         | Availability dot/text                                                        | ProductInfo                                                                             |
| `src/components/product/index.ts`                              | Product component exports used by detail route                               | Product detail page                                                                     |
| `src/features/products/product-customization.storage.ts`       | Per-product keys/migration/Spotify validator/clear event/orphan cleanup      | ProductHero, ProductInfo, CustomizationInputs, cart storage/item, checkout helper/modal |
| `src/features/products/index.ts`                               | Customization storage exports                                                | ProductHero/Info, cart-item, customization inputs, modal, features barrel               |
| `src/components/home/ProductShelf/ProductCard.tsx`             | Catalog links/price/images; no current add control                           | Catalog/product shelf consumers; upstream navigation only                               |
| `src/components/home/ProductShelf/ProductCardCartButton.tsx`   | Unused optional quick-add/options component with cart pre-save               | No importing/rendering source caller found                                              |
| `src/lib/product.ts`                                           | Price validity/INR/image/unique-active-SKU helpers                           | Cart item/storage/selectors UI, product components, helper                              |
| `src/types/product.ts`                                         | Catalog Product/Variant/capability types and image sorting                   | Product service/components, product helpers; type barrel                                |
| `src/services/product/product.service.ts`                      | Catalog API functions; get-by-slug used for verification                     | checkout helper, server product loader, catalog hooks/initialization                    |
| `src/services/product/index.ts`                                | Product service export                                                       | helper, product loader/hooks, services barrel                                           |
| `src/hooks/product/useProduct.ts`                              | Available detail query; not used for order preparation                       | Product-hook barrel/catalog API; no modal call                                          |

Product page loading/error/not-found components are catalog route support, not Order loading/errors. Share/wishlist/trust/description/related-product controls on the PDP do not mutate order requests; their implementations belong to the product/wishlist module. The Order-specific contract consumes only the snapshots/preparation links above.

### Authentication and customer/profile dependencies

| File                                           | Purpose / renders                                       | Used By                                                   |
| ---------------------------------------------- | ------------------------------------------------------- | --------------------------------------------------------- |
| `src/app/auth/page.tsx`                        | Server auth page wrapper/heading/AuthForm               | App Router `/auth`                                        |
| `src/features/auth/AuthForm.tsx`               | Controlled phone/OTP/reCAPTCHA sign-in UI               | auth route                                                |
| `src/features/auth/AuthProvider.tsx`           | Session setup/context/login/OTP/logout, Redux sync      | AppProviders; useAuth from AuthForm/ProfileView           |
| `src/features/auth/store/auth-slice.ts`        | Auth state/actions/status/user selectors                | store registration, AuthProvider/hooks; modal status read |
| `src/features/auth/store/auth-hooks.ts`        | Selector wrappers                                       | UserMenu useAuthStatus; auth store barrel                 |
| `src/features/auth/store/index.ts`             | Auth store exports                                      | auth/index.ts                                             |
| `src/features/auth/index.ts`                   | Store/AuthProvider exports                              | AppProviders, ProfileView, features barrel                |
| `src/lib/firebase/client.ts`                   | Singleton Firebase app/config                           | Firebase auth/storage helpers                             |
| `src/lib/firebase/auth.ts`                     | Browser auth instance/current-user bearer               | AuthProvider/AuthForm; lazy Axios import                  |
| `src/lib/firebase/persistence.ts`              | Local session mode/profile fallback                     | AuthProvider                                              |
| `src/lib/firebase/storage.ts`                  | Supported image upload, bounds, download URL            | Lazy checkout helper import                               |
| `src/app/profile/page.tsx`                     | Server account page wrapper                             | App Router `/profile`                                     |
| `src/features/profile/ProfileView.tsx`         | Customer query/name/phone/loading/retry/shopping/logout | profile route via profile barrel                          |
| `src/features/profile/index.ts`                | ProfileView export                                      | profile route; features barrel                            |
| `src/services/customer/customer.service.ts`    | GET me and CustomerProfile shape                        | ProfileView; not checkout                                 |
| `src/services/customer/index.ts`               | Customer service export                                 | ProfileView, services barrel                              |
| `src/components/layouts/UserMenu/UserMenu.tsx` | Auth/profile navigation icon                            | DesktopHeader; not Order history                          |

### Shared state, transport, providers, and styling

| File                                              | Purpose / renders                                                          | Used By                                                                     |
| ------------------------------------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `src/app/layout.tsx`                              | Root metadata/html/body/provider/header/main/footer                        | App Router root                                                             |
| `src/providers/app-providers.tsx`                 | Global provider nesting, cart/modal/toasts                                 | Root layout via provider barrel                                             |
| `src/providers/QueryProvider.tsx`                 | Query client/defaults/devtools/init wrapper                                | AppProviders                                                                |
| `src/providers/index.ts`                          | Provider exports                                                           | Root layout                                                                 |
| `src/store/store.ts`                              | makeStore, six reducer registration, inferred types                        | StoreProvider, typed hooks, slice RootState types                           |
| `src/store/provider.tsx`                          | Redux boundary, bag hydration/subscription/cross-tab save/toasts           | AppProviders via store barrel                                               |
| `src/store/index.ts`                              | Factory/provider exports                                                   | providers, hooks, state type imports                                        |
| `src/hooks/redux.ts`                              | Typed Redux dispatch/selector/store hooks                                  | All active cart/checkout/auth/UI interaction components                     |
| `src/hooks/useAppInitialization.ts`               | Health/catalog warmup, not orders                                          | QueryProvider                                                               |
| `src/hooks/index.ts`                              | Hook exports including Redux/initialization/catalog                        | Cart/checkout/auth wrappers/components                                      |
| `src/features/ui/store/ui-slice.ts`               | Shared activeModal and other UI state                                      | store registration, cart summary/drawer/modal, UI hooks                     |
| `src/features/ui/store/ui-hooks.ts`               | Exported UI selector wrappers                                              | UI barrel; current order components select directly                         |
| `src/features/ui/store/index.ts`                  | UI actions/hooks export                                                    | ui/index.ts                                                                 |
| `src/features/ui/index.ts`                        | UI feature barrel                                                          | CartSummary/Drawer, CheckoutModal, ProductInfo/card-button, features barrel |
| `src/features/user/store/user-slice.ts`           | Registered preferences scaffold                                            | store registration, preferences hook; no order preference consumer          |
| `src/features/user/store/user-hooks.ts`           | Preferences wrapper                                                        | user store barrel; no modal consumer                                        |
| `src/features/user/store/index.ts`                | Preferences exports                                                        | user/index.ts                                                               |
| `src/features/user/index.ts`                      | User-preference exports                                                    | features/index.ts                                                           |
| `src/features/index.ts`                           | Feature aggregation, including empty orders                                | Public feature import surface; no own UI                                    |
| `src/services/api/api.ts`                         | Axios instance/interceptors/empty unauthorized placeholder                 | Services and initialization via API barrel                                  |
| `src/services/api/http-client.ts`                 | Compatibility alias export                                                 | Available direct import path; order service uses API barrel instead         |
| `src/services/api/endpoints.ts`                   | Encoded path builders and ORDERS/CUSTOMERS_ME                              | Order/product/customer services and initialization                          |
| `src/services/api/errors.ts`                      | Runtime ApiError/parser                                                    | Axios interceptor; modal error mapping via barrel                           |
| `src/services/api/types.ts`                       | ApiResponse/error payload/options contracts                                | Services/parser via API barrel                                              |
| `src/services/api/index.ts`                       | Shared API exports                                                         | Order/product/customer services and modal                                   |
| `src/services/index.ts`                           | Aggregated service exports                                                 | Available shared service surface; order code uses narrower paths            |
| `src/types/api.ts`                                | Separate generic API interfaces; errorCode not transport parser code field | types/index.ts export; order transport instead uses services/api/types.ts   |
| `src/types/index.ts`                              | Type-only shared contracts export                                          | Cart/checkout/product/order service type imports                            |
| `src/config/env.ts`                               | Required URL/positive timeout configuration                                | API through config barrel                                                   |
| `src/config/index.ts`                             | Env/navigation exports                                                     | api.ts                                                                      |
| `src/lib/queryKeys.ts`                            | Product/category/health keys only, no orders                               | QueryProvider initialization/catalog hooks                                  |
| `src/services/queries/query-keys.ts`              | Query-key compatibility export                                             | services queries barrel                                                     |
| `src/services/queries/index.ts`                   | Query-key exports                                                          | services/index.ts                                                           |
| `src/app/globals.css`                             | Tailwind imports/base/utilities/focus/reduced-motion                       | Root layout                                                                 |
| `src/app/theme.css`                               | Semantic light/dark tokens/fonts/animations                                | globals.css                                                                 |
| `src/components/ui/button.tsx`                    | Shared cva Button; not imported by order components                        | Other shared UI consumers, not modal/cart                                   |
| `src/utils/cn.ts`                                 | clsx + tailwind-merge class helper                                         | Shared Button via utils barrel; not direct modal API                        |
| `src/components/layouts/Header/Header.tsx`        | Responsive dynamic branch via external-store media subscription            | Root layout via layouts barrel                                              |
| `src/components/layouts/Header/DesktopHeader.tsx` | Desktop cart/auth links and sticky shell                                   | Header dynamic import                                                       |
| `src/components/layouts/Header/MobileHeader.tsx`  | Mobile cart link/menu shell                                                | Header dynamic import                                                       |
| `src/components/layouts/Header/index.ts`          | Header component export                                                    | layouts/index.ts                                                            |
| `src/components/layouts/index.ts`                 | Header/footer layout exports                                               | RootLayout                                                                  |
| `src/utils/index.ts`                              | Utility export barrel                                                      | Shared Button's cn import; no order-specific behavior                       |
| `src/components/ui/index.ts`                      | Shared Button export barrel                                                | Shared UI import surface; checkout uses native buttons                      |

### Configuration, tests, and order-related policy copy

| File                                      | Purpose                                                                                      | Used By                                                           |
| ----------------------------------------- | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `package.json`                            | Dependency versions and dev/build/lint/typecheck/format scripts; no checkout test npm script | Package tooling                                                   |
| `tsconfig.json`                           | Strict TS/bundler resolution/@/* mapping                                                     | TypeScript/Next.js tooling                                        |
| `next.config.ts`                          | Broad HTTP(S) remote image patterns and category redirect; no Order rewrites                 | Next.js runtime/build                                             |
| `postcss.config.mjs`                      | Tailwind v4 PostCSS plugin                                                                   | Build stylesheet pipeline                                         |
| `.env`                                    | Local configuration file exists; values intentionally not documented                         | Framework/env loading; source consumes names in section 29        |
| `AGENTS.md`                               | Repository instruction to read bundled Next.js guides before coding                          | Developer/agent workflow, not application runtime                 |
| `tests/checkout-regression.cjs`           | Actual-module Node regression suite with stubs; seven tests                                  | Explicit node --test command                                      |
| `tests/checkout-browser.mjs`              | Disposable Chrome fixture interception and end-to-end submit/retry checks                    | Explicit Node command, running frontend/debug browser             |
| `docs/checkout-customization-audit.md`    | Historical audit with source-conflicting decisions                                           | Developer reference only; stale portions identified in section 32 |
| `docs/modules/product-module.md`          | Related product documentation                                                                | Product-module developer context; not runtime Order contract      |
| `docs/frontend-product-workflow-audit.md` | Related product/cart workflow audit                                                          | Developer context; current source remains authoritative           |
| `src/app/policies/shipping/page.jsx`      | Static delivery/tracking/contact-cancellation statements                                     | App Router policy route; no API                                   |
| `src/app/policies/refund/page.jsx`        | Static order-confirmation/cancellation/returns statements                                    | App Router policy route; no API                                   |
| `src/app/policies/payment/page.jsx`       | Static payment descriptions                                                                  | App Router policy route; does not enable checkout payment methods |
| `src/app/policies/privacy/page.jsx`       | Static collection/use statements mentioning order information                                | App Router policy route                                           |
| `src/app/policies/terms/page.jsx`         | Static terms mentioning service/order data                                                   | App Router policy route                                           |
| `src/app/policies/faq/page.tsx`           | Static ordering/shipping/return answers                                                      | App Router policy route; no shipping quote/order tracking API     |

The generic browser-cookie helper (`src/lib/browser-cookies.ts`) and date formatter (`src/utils/format-date.ts`) are not called by current checkout/order code. Presence of js-cookie/date-fns dependencies must not be documented as order-token cookies or timeline formatting. The wishlist reducer is registered alongside the cart, but wishlist actions do not create orders.

### Ownership summary for a new developer

| Change/debug task                          | Start here                                                                              |
| ------------------------------------------ | --------------------------------------------------------------------------------------- |
| Change required fields or billing behavior | CheckoutModal schema/AddressFields, then CheckoutField and OrderAddress contract        |
| Change checkout entry/open/close           | CartSummary, ui-slice, app-providers, modal effects/close callback                      |
| Fix catalog/variant mismatch               | checkout-customization, product/OrderItemRequest types, cart snapshots                  |
| Fix image recovery                         | checkout helper, Firebase storage, image replacement reducer, StoreProvider persistence |
| Investigate duplicate/retry behavior       | Submission storage, finalized payload, ref lock, backend idempotency contract           |
| Change identity/token behavior             | Order service/token storage, Firebase auth interceptor, AuthProvider logout             |
| Change confirmation                        | Private Success function and actual OrderCreateResponse                                 |
| Change bag identity/persistence            | Cart slice/selectors/storage, product draft cleanup, regression/browser fixtures        |
| Add history/details/status timeline        | Currently absent; first verify backend retrieval/identity/status contracts              |

This documentation adds no runtime features, backend calls, storage changes, or application refactors. It records the implemented creation system and its explicit limits so extensions can be made without relying on invented routes or stale historical notes.

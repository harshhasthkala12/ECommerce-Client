# Frontend payment gateway integration audit and plan

Status: Phase F6 payment contract update complete; manual sandbox and production validation not started  
Audit date: 2026-09-20  
Scope: the current Next.js working tree and read-only inspection of the sibling NestJS source in `../server`

Phase F6 reconciles the customer payment model with the live backend: new Orders use `cod`, `partial_cod`, or `upi`; canonical payment statuses are `pending`, `partially_paid`, `paid`, `failed`, and `refunded`; and `partially_paid` is terminal for Partial COD. PhonePe remains the technical UPI gateway and the backend route names remain unchanged. No provider SDK, popup, iframe, global background poller, new recovery Order, or direct provider-status call is present.

The rest of this file retains the F0-F5 audit and phased design as historical context. Where an older section names `phonepe` as a public payment method or says Partial COD stops after Order creation, this F6 contract and the authoritative `FRONTEND_PAYMENT_MODULE.md` supersede it.

### Phase status

| Phase | Status   | Result                                                                                                  |
| ----- | -------- | ------------------------------------------------------------------------------------------------------- |
| F0    | Complete | Source-backed audit and implementation plan.                                                            |
| F1    | Complete | Payment service/types, Redux/recovery support, error parsing, public configuration, and mocked tests.   |
| F2    | Complete | Checkout selection, same-Order initiation retry, recovery persistence, and full-page redirect.          |
| F3    | Complete | Return/status route, recovery restoration, bounded polling, terminal UX, and same-Order retry.          |
| F4    | Complete | Interrupted recovery, visibility/offline resilience, cleanup isolation, and safeguards.                 |
| F5    | Complete | Authoritative module guide, README reconciliation, go-live guide, QA checklist, and final audit.        |
| F6    | Complete | Public UPI/Partial COD contract, canonical statuses, amount breakdowns, compatibility, docs, and tests. |

## 1. Executive result

The backend routes required for Order creation and the PhonePe-backed UPI gateway exist:

- `POST /orders`
- `POST /payments/phonepe/initiate`
- `GET /payments/phonepe/status/:orderNumber`

The frontend checkout supports only `cod`, `partial_cod`, and `upi`. Both Partial COD and UPI save the returned guest token and recovery record, initiate the exact existing Order through `POST /payments/phonepe/initiate`, and assign the private checkout URL to `window.location.href`. PhonePe is never exposed as a customer method. The return page restores the record after refresh, tab reopen, or browser restart within policy and trusts only `GET /payments/phonepe/status/:orderNumber`.

The safe integration boundary is:

1. Create one durable Order with `paymentMethod: "upi"` or `paymentMethod: "partial_cod"` and the existing UUID-v4 order idempotency key.
2. Save the returned order access token before any payment call.
3. Persist a minimal recovery record containing the backend method, canonical status, and `onlineAmount`/`codAmount` split without provider-sensitive data.
4. Initiate or reuse a PhonePe attempt for that same Order. Do not create another Order to retry payment.
5. Perform a full-page navigation to the returned private `tokenUrl` after recovery persistence.
6. Treat the provider return redirect only as a prompt to verify.
7. Poll the backend status route until the provider attempt is terminal; use canonical `paymentStatus` for customer meaning.
8. Treat `partially_paid` as successful terminal Partial COD, and display the backend's `onlineAmount` and `codAmount` without calculation.

### Remaining go-live gates

| Gate               | Current finding                                                                                                                     | Required resolution                                                                                 |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Redirect URL       | The live frontend route is `/payment/status`; deployment environment values were not validated by source inspection.                | Configure `PHONEPE_REDIRECT_URL_BASE` as the exact deployed frontend origin plus `/payment/status`. |
| Error codes        | Completed in F1: `ApiError.errorCode` now preserves backend top-level `errorCode`; `code` remains a compatibility alias.            | Use `errorCode` for later payment decisions without breaking existing consumers.                    |
| Success semantics  | UPI/Partial COD confirmation renders only after backend attempt `COMPLETED`; redirect/query data never declares success.            | Validate `paid` and `partially_paid` against sandbox reconciliation before production.              |
| Poll cadence       | Completed in F3: the page consumes the configured interval, enforces a configured timeout, prevents overlap, and aborts on unmount. | Tune public timing values during sandbox validation if needed.                                      |
| Shared dirty files | Checkout, pricing, order types/services, API setup, and tests already have local changes.                                           | Preserve those edits during deployment preparation and any future maintenance.                      |

## 2. Evidence and authority

> Historical baseline below: F0-F5 wording is preserved to show the implementation sequence. The current public contract is the F6 snapshot above and `FRONTEND_PAYMENT_MODULE.md`.

The live source was treated as authoritative. Historical frontend documents were consulted at their actual locations:

- `docs/order/frontend-order-workflow-audit.md`
- `docs/order/checkout-customization-audit.md`
- `docs/order/FRONTEND_ORDER_MODULE.md`
- `docs/order/frontend-order-workflow-fixes.md` as adjacent implementation history

Several historical statements have since changed, particularly variant identity, singular customization image submission, pricing units, shipping/discount calculation, and current checkout file boundaries. This plan therefore cites current code contracts rather than copying old conclusions.

Provider-browser behavior was cross-checked against PhonePe's current Standard Checkout documentation, including its requirement to verify final status after the PayPage flow. The approved frontend architecture for this project is explicitly full-page redirect: no PhonePe SDK and no iframe. Phase F2 keeps the returned `tokenUrl` only in memory, persists recovery without it, and then performs the browser handoff. See [Integration Steps](https://developer.phonepe.com/payment-gateway/website-integration/standard-checkout/api-integration/integration-steps).

## 3. Current frontend audit

### 3.1 Checkout flow

1. `CartSummary` opens the globally mounted checkout modal by setting `activeModal` to `"checkout"`.
2. `AppProviders` dynamically loads `CheckoutModal` with SSR disabled.
3. React Hook Form plus Zod validates shipping, optional email, conditional billing, and a payment method limited to `cod | partial_cod | phonepe`.
4. `prepareOrderItems` refetches products by slug, verifies product/SKU availability and exact rupee price, validates customization permissions, uploads at most one local customization image, and returns the backend SKU-only item shape.
5. The checkout builds `OrderCreateRequest`, optionally includes a signed discount quote, fingerprints the finalized body, and persists a UUID-v4 idempotency key.
6. It explicitly persists the latest cart (including completed upload URLs) before `POST /orders`.
7. COD/partial-COD success reconciles purchased cart quantities, clears checkout state, and renders `CheckoutSuccess` inside the modal.
8. PhonePe success saves `accessToken`, persists recovery, clears only the completed Order-submission key, initiates payment for that Order, and performs a full-page redirect.
9. Order-creation failure retains the original checkout flow. Payment-initiation failure retains the created Order, cart, token, and recovery and exposes retry/cancel without another Order.

The durable `hhk.phonepe.payment.v1` record is the implemented intermediate “Order created, payment incomplete” state.

### 3.2 Cart persistence

- Cart key: `hhk-cart` in `localStorage`; envelope version 3.
- Hydration occurs in `StoreProvider`; migrations are rewritten immediately.
- Stable line identity combines product ID, selected SKU, and a customization signature/hash. Uploaded URLs do not change the persisted line ID.
- Customized copies remain independent; exact identities may merge quantity up to 100.
- Storage parsing validates snapshots, quantities, SKU, price, images, and repairs legacy shapes.
- Cross-tab `storage` events rehydrate the cart.
- Successful checkout subtracts the submitted snapshot rather than blindly clearing the whole cart.
- Storage failures are surfaced through toast or block order submission, depending on where they occur.

PhonePe implication: once an Order is durably created, its submitted lines belong to that Order. Persist payment recovery state before consuming those lines, then retry payment against the same `orderNumber`; do not rebuild a new order from the cart.

### 3.3 Guest-token flow

- Key: `hhk-order-access-token` in `localStorage`.
- `POST /orders` omits `X-Order-Access-Token` for the first guest order. The backend derives a 43-character base64url token from the order idempotency key and returns it.
- Later order creates send the retained token, grouping orders into the same guest scope.
- Firebase `Authorization: Bearer ...` is attached independently by the shared Axios interceptor when available.
- Token storage failures are silently ignored today, and logout does not clear the order token.
- Both PhonePe customer routes require `X-Order-Access-Token` even when Firebase authentication is present. The redirect/return page must therefore run on an origin that can read the same local storage.
- The token is a credential protecting order and address data. It must never be copied into a query string, provider URL, logs, analytics, or error telemetry.

### 3.4 Order creation

- Service: `src/services/order/order.service.ts`.
- Endpoint: centralized `ENDPOINTS.ORDERS` (`/orders`).
- Headers: required UUID-v4 `Idempotency-Key`; optional retained `X-Order-Access-Token`; optional Firebase bearer added by the shared client.
- Request items contain `variantSku`, `quantity`, and optional singular `customization.image`; no client totals are sent.
- Pricing in Order requests/responses is integer INR rupees. PhonePe attempt amounts are integer paise.
- Frontend fingerprinting is SHA-256 over `JSON.stringify(payload)`. The saved key is reused only for the identical frontend serialization and a backend-compatible UUID v4.
- The response is unwrapped from `response.data.data` into `{ order, accessToken }`.
- The backend stores the new order with `status: "pending"` and `payment.status: "pending"`, including for COD.

### 3.5 Payment-related UI

- Selectable checkout methods: Cash on Delivery, Partial Cash on Delivery, and PhonePe.
- `PaymentMethod` includes `phonepe`; the selector deliberately exposes only the three methods above.
- PhonePe initiation locks checkout controls and shows `Redirecting to PhonePe...`.
- Initiation failure shows retry/cancel while preserving the same Order and cart.
- `/payment/status` provides loading, waiting, processing, completed, failed, expired, timeout, missing, stale, retry, offline, and reconnect UX.
- There is no PayPage SDK, popup, iframe, refund UI, direct provider status call, or global poller.

### 3.6 Success and failure flow

Current success:

- COD/partial COD retain the immediate `CheckoutSuccess` path after Order creation.
- PhonePe renders success only after the backend status endpoint returns `COMPLETED`.
- Completed PhonePe cleanup clears recovery/payment state and completes the existing cart/draft/discount cleanup.

Current failure:

- Validation, catalog, customization, upload, storage, and Order-creation errors retain the existing inline checkout handling.
- Payment-initiation failure is distinct and offers same-Order retry/cancel.
- The return page separately represents temporary transport errors, verification timeout, missing/stale recovery, canonical `FAILED`, and canonical `EXPIRED`.
- Backend `message`, HTTP `status`, and `errorCode` are preserved through normalized API errors.

### 3.7 Existing loading and concurrency states

| State               | Current behavior                                                                           |
| ------------------- | ------------------------------------------------------------------------------------------ |
| Cart hydration      | Skeleton on cart page/drawer until Redux hydration completes.                              |
| Checkout bundle     | Dynamically loaded with SSR disabled; no explicit dynamic-import fallback.                 |
| Discount validation | Apply button spinner, input/actions disabled, in-flight ref prevents duplicates.           |
| Checkout submit     | Synchronous ref lock plus `busy`/`isSubmitting`; fieldset, close, and submit are disabled. |
| Catalog preparation | Included under generic “Placing Order…” copy.                                              |
| Image uploads       | Progress copy `Uploading images (n/total)...`.                                             |
| Order POST          | Spinner with “Placing Order...”.                                                           |
| PhonePe initiation  | Locked controls and spinner with `Redirecting to PhonePe...`; same-Order retry on failure. |
| Status verification | Loading/processing/waiting states, one bounded poller, and temporary-error notices.        |
| Recovery retry      | Synchronous click guard plus disabled controls while offline or processing.                |

### 3.8 API client usage

- One Axios client owns base URL, JSON headers, credentials, timeout, Firebase bearer attachment, development logging, and error normalization.
- `NEXT_PUBLIC_API_URL` is required and has trailing slash removed; default timeout is 15 seconds.
- Services use the `ApiResponse<T>` envelope and return only `.data.data`.
- Endpoint path segments are URL-encoded where helpers exist.
- No cancellation signal is currently threaded through order service methods, although `RequestOptions` defines one.
- Completed in F1: `parseApiError` preserves top-level `errorCode`, plus existing nested/top-level legacy `code` shapes. `ApiError.code` remains a compatibility alias.

### 3.9 Public payment configuration (F1/F3)

| Variable                                  | Default           | Purpose                                                                                                  |
| ----------------------------------------- | ----------------- | -------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_PHONEPE_STATUS_ROUTE`        | `/payment/status` | Validates the intended safe return route. The live App Router route is statically `/payment/status`.     |
| `NEXT_PUBLIC_PHONEPE_REDIRECT_BEHAVIOR`   | `full-page`       | Validates the only supported behavior; navigation is statically implemented with `window.location.href`. |
| `NEXT_PUBLIC_PHONEPE_POLL_INTERVAL_MS`    | `3000`            | Delay between settled backend status calls.                                                              |
| `NEXT_PUBLIC_PHONEPE_POLL_TIMEOUT_MS`     | `120000`          | Maximum duration of one automatic verification session.                                                  |
| `NEXT_PUBLIC_PHONEPE_RECOVERY_MAX_AGE_MS` | `86400000`        | Maximum age for automatic recovery and same-Order self-service retry.                                    |

These are public behavior settings only. No PhonePe client secret, OAuth credential, webhook secret, guest token, or provider authorization value is exposed to Next.js.

## 4. Verified backend contracts

This verification is against source and tests, not a claim that a deployed environment was called.

### 4.1 `POST /orders`

| Item              | Contract                                                                                                                             |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Exists            | `OrderController.create`; `OrdersModule` is imported by `AppModule`.                                                                 |
| Success           | HTTP 201.                                                                                                                            |
| Headers           | UUID-v4 `Idempotency-Key` required. `X-Order-Access-Token` optional on create. Firebase bearer optional and independent.             |
| Body              | Existing customer/shipping/billing/items/discount contract; `paymentMethod` accepts `phonepe`. Unknown fields are rejected.          |
| Result            | Standard envelope whose `data` is `{ order, accessToken }`.                                                                          |
| New PhonePe order | `order.status = pending`, `order.payment.method = phonepe`, `order.payment.status = pending`.                                        |
| Replay            | Scoped by access-token hash plus idempotency-key hash; same canonical body replays, changed body returns 409 `IDEMPOTENCY_CONFLICT`. |

`Idempotency-Key` belongs to Order creation only. It must not be added to the PhonePe routes.

### 4.2 `POST /payments/phonepe/initiate`

| Item        | Contract                                                                                                                                                             |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Exists      | `PaymentController.initiate`; `PaymentsModule` is imported by `AppModule`.                                                                                           |
| Success     | HTTP 200.                                                                                                                                                            |
| Header      | `X-Order-Access-Token` required, including for authenticated customers.                                                                                              |
| Body        | Exactly `{ "orderNumber": "ORD-YYYYMMDD-12HEX" }`; amount, redirect URL, currency, and unknown fields are rejected.                                                  |
| Idempotency | No `Idempotency-Key`. Service reuses a valid active pending attempt and allocates a later attempt only after a terminal/recoverable prior attempt, subject to a cap. |
| Result      | Standard envelope. `data` is `{ merchantOrderId, amount, currency: "INR", expireAt, state: "PENDING", tokenUrl }`.                                                   |
| Units       | `amount` is integer paise, converted once from the saved Order's integer-rupee grand total.                                                                          |
| Privacy     | `tokenUrl` is a temporary private checkout capability. It is allowlisted only on initiation and must not be logged or durably persisted.                             |

### 4.3 `GET /payments/phonepe/status/:orderNumber`

| Item     | Contract                                                                                                                                                                                                                   |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Exists   | `PaymentController.status`.                                                                                                                                                                                                |
| Success  | HTTP 200.                                                                                                                                                                                                                  |
| Header   | `X-Order-Access-Token` required even with Firebase bearer.                                                                                                                                                                 |
| Path     | Strict `ORD-YYYYMMDD-12HEX` format; the frontend must encode the segment and reject absent/invalid return parameters before calling.                                                                                       |
| Behavior | Authorizes the Order, finds the latest attempt, and canonically reconciles a non-terminal attempt with PhonePe.                                                                                                            |
| Result   | Standard envelope. `data` is `{ merchantOrderId, amount, currency: "INR", expireAt?, state }`. It deliberately excludes `tokenUrl`, attempt count, transaction details, provider snapshots, and internal `pollIntervalMs`. |

### 4.4 Response envelope

Success:

```json
{
  "success": true,
  "timestamp": "2026-09-19T00:00:00.000Z",
  "data": {}
}
```

Error:

```json
{
  "success": false,
  "timestamp": "2026-09-19T00:00:00.000Z",
  "path": "/payments/phonepe/status/ORD-20260919-ABCDEF123456",
  "statusCode": 409,
  "message": "Order is not payable",
  "errorCode": "ORDER_NOT_PAYABLE"
}
```

The frontend `ApiErrorPayload` includes `errorCode?: string`, and `parseApiError` prefers it before transport-level Axios codes.

### 4.5 Payment state contract

| Attempt state | Terminal | Frontend meaning/action                                                                                                     |
| ------------- | -------- | --------------------------------------------------------------------------------------------------------------------------- |
| `CREATED`     | No       | Reserved/recovery state. Show verification in progress and poll; initiation itself cannot successfully return this state.   |
| `PENDING`     | No       | PayPage active or provider result not final. Continue bounded polling.                                                      |
| `COMPLETED`   | Yes      | Canonical success. The backend has applied Order payment `paid` and Order status `confirmed` before returning successfully. |
| `FAILED`      | Yes      | Attempt failed; Order remains pending/retryable. Offer “Try payment again,” which calls initiate for the same Order.        |
| `EXPIRED`     | Yes      | Attempt expired; Order remains pending/retryable. Offer the same-order retry.                                               |

Do not map a provider redirect, tab focus, or a 2xx initiation response to payment success.

### 4.6 Redirect expectations

- The backend owns `PHONEPE_REDIRECT_URL_BASE` and appends/replaces only the `orderNumber` query parameter before calling PhonePe.
- Proposed value: `<same frontend origin>/payment/status`.
- The return page receives no guest token and no trustworthy success flag.
- It must read the existing local access token, validate the order-number shape, and call the status endpoint.
- The checkout URL (`tokenUrl`) must never be appended to the return URL.
- Same-origin is operationally important because both the guest token and pending-payment record are browser-origin scoped.
- The approved full-page redirect uses no SDK, popup, or iframe. The implemented `/payment/status` page is the recovery and verification entrypoint.

## 5. Target architecture

```mermaid
flowchart LR
  C[CheckoutModal] --> O[orderService.createOrder]
  O --> A[(order access token)]
  O --> R[(minimal pending payment record)]
  R --> P[paymentService.initiate]
  P --> S[In-memory private tokenUrl]
  S --> F[Full-page browser redirect]
  F --> V[Payment verifier/poller]
  Q[/payment/status?orderNumber/] --> V
  V --> T[paymentService.status]
  T -->|COMPLETED| Y[Confirmed payment UI]
  T -->|FAILED/EXPIRED| N[Retry same Order]
  T -->|CREATED/PENDING| V
```

### Ownership boundaries

- Checkout continues to own address validation, catalog refresh, customization upload, discount quote, and Order creation.
- A payment service owns only the two backend PhonePe calls and envelope unwrapping.
- The payment Redux module owns request state and a minimal recovery projection; `StoreProvider` hydrates and persists that projection.
- The Phase F2 checkout handoff coordinator persists recovery before consuming the in-memory URL.
- The Phase F4 polling controller owns one bounded, abortable, non-overlapping backend-verification loop per mounted return page and exposes explicit pause/resume lifecycle controls.
- The dedicated App Router `/payment/status` page owns full-page redirect recovery and terminal presentation.
- Presentational components receive explicit states; they do not infer success from URL parameters or provider navigation.

### Pending-payment record

Phase F2 extends the versioned `localStorage` record `hhk.phonepe.payment.v1` for redirect recovery:

```ts
interface PaymentRecoveryState {
  orderNumber: string;
  merchantOrderId: string | null;
  state: PaymentState | null;
  lastPollTime: number | null;
  paymentMethod: "phonepe";
  timestamp: number;
  guestToken: string;
}
```

The same guest token is also written through the existing order-access-token storage API before initiation. Do not store `tokenUrl`, customer/address data, provider credentials/details, or a claimed success state in this record.

Because recovery and the matching guest token use `localStorage`, refresh, tab close/reopen, and browser restart can resume within the configured recovery-age window. Stale cleanup removes both the recovery record and only the matching guest token, so a newer checkout token cannot be removed accidentally.

### Commit boundary for cart/order state

For PhonePe:

1. Receive a successful `POST /orders` response.
2. Save `accessToken`.
3. Persist the recovery record before payment initiation. If that write fails, keep the cart and show the payment retry state.
4. Clear the completed order-submission key, retain the cart/draft/discount, and initiate payment for the recorded Order.
5. If initiation, navigation, user interaction, or verification fails, retry against the recorded `orderNumber`, never by posting a new Order.
6. Only backend `COMPLETED` clears the retained cart and checkout draft/discount. `FAILED` preserves durable retry context; backend `EXPIRED` clears durable recovery/token isolation while retaining in-memory same-page retry context.
7. Stale policy cleanup stops verification, clears the matching abandoned recovery/token, and leaves an explanatory recovery screen with the non-secret Order number.

COD and partial-COD keep the existing post-create completion path.

## 6. Implemented and planned UI flow

### Checkout

1. Completed in F2: add a third radio option, “PhonePe,” value `phonepe`.
2. Keep pricing, discount, address, and customization behavior unchanged.
3. Completed in F2: change the idle submit label contextually to “Pay with PhonePe.”
4. Completed in F2: retain existing upload/order spinners, then show “Redirecting to PhonePe...” during initiation and navigation.
5. Completed in F2: prevent closing/double submission during writes. Full-page navigation begins only after the recovery state is durable.

### Provider handoff (implemented in F2)

- Do not load a PhonePe browser SDK and do not create an iframe.
- Retain the returned URL only in Redux memory and perform one full-page assignment with `window.location.href` after durable recovery persistence.
- Never place the guest access token, claimed result, or internal state into the provider URL.
- On return, immediately verify through the backend. A return redirect alone never proves success or failure.

### Return/resume page

- Implemented route: `/payment/status?orderNumber=...`.
- Load and validate durable recovery first. A valid URL `orderNumber` is only a fallback locator when the existing guest-token store can authorize backend verification.
- If stored recovery and the URL disagree, stored recovery wins; no result/status/success query value is read.
- Reject missing, malformed, or stale recovery gracefully without making an unauthorized request.
- Stale recovery is explicitly explained, then its recovery record and matching guest token are cleared to prevent leakage into a future checkout.
- Start canonical backend verification immediately for valid recovery and offer “Check again” after the automatic timeout.
- On `FAILED`/`EXPIRED`, offer `Retry Payment` using the same Order and guest token.
- Show the Order identity and approximate remaining recovery window; disable retry offline and synchronously reject rapid duplicate clicks.

### Terminal screens

- `COMPLETED`: `Payment confirmed.` / `Order confirmed`, order number, amount converted from paise once, completion-only cart cleanup, and continue-shopping action.
- `FAILED`: `Payment failed`, retry same Order, and continue-shopping secondary action.
- `EXPIRED`: `Payment session expired`, retry same Order.
- `PENDING`: `Waiting for payment confirmation...` while polling continues.
- `CREATED`: `Payment is still being processed.` while polling continues.
- Still pending after the automatic window: `Verification is taking longer than expected` with a manual backend check; no result is assumed.

## 7. Loading-state design

| Phase            | Controls                                            | Copy/indicator                  | Exit                       |
| ---------------- | --------------------------------------------------- | ------------------------------- | -------------------------- |
| Preparing        | Checkout locked                                     | Preparing your order…           | Items validated or error   |
| Uploading        | Checkout locked                                     | Existing per-image progress     | Upload complete/error      |
| Creating order   | Checkout locked                                     | Creating your order…            | 201/error                  |
| Saving recovery  | Checkout locked                                     | Securing payment recovery…      | Stored/error               |
| Initiating       | Checkout locked                                     | Redirecting to PhonePe...       | 200/error                  |
| Redirect handoff | Checkout remains locked                             | Redirecting to PhonePe...       | Full-page navigation/error |
| Verifying        | Retry unavailable while the single poller is active | Backend-state-specific progress | Terminal/timeout           |
| Retry initiation | Single-flight; same Order/token                     | Opening PhonePe again...        | PayPage/error              |

Phase F2 uses the existing synchronous ref/single-flight guard in addition to disabled React state. Phase F3 schedules the next status request only after the previous request settles, refuses a duplicate `start()`, hides retry while polling, and aborts the active request during unmount cleanup.

## 8. Error-state design

| Condition                                         | Classification                                   | User action                                                                                                |
| ------------------------------------------------- | ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| Order validation/catalog/upload/discount error    | Pre-order                                        | Existing inline correction/retry; cart retained.                                                           |
| Order request network/5xx                         | Order outcome uncertain                          | Retry identical body with same `Idempotency-Key`; do not initiate payment without a create response/token. |
| Pending-record storage failure                    | Order exists but recovery is not durable         | Keep cart/idempotency state; allow identical replay and retry storage.                                     |
| Invalid/missing checkout URL                      | Order exists; payment not opened                 | Stop navigation, keep recovery state, and retry initiation for the same Order.                             |
| Initiate 401                                      | Access token missing/invalid                     | Stop; never fall back to Firebase-only auth. Explain browser/session limitation.                           |
| Initiate/status 404                               | Order or payment attempt absent/out of scope     | If no attempt was created, allow initiate retry; otherwise show support-safe error.                        |
| `PAYMENT_INITIATION_IN_PROGRESS`                  | Recoverable concurrency/unknown provider outcome | Poll status; do not create another Order or blindly re-initiate.                                           |
| `PAYMENT_ALREADY_COMPLETED`                       | Likely already paid                              | Poll status/order state and render canonical success when confirmed.                                       |
| `ORDER_NOT_PAYABLE`                               | Order state conflict                             | Stop payment retry and show support-safe message.                                                          |
| `PAYMENT_ATTEMPT_LIMIT_REACHED`                   | Terminal for self-service retry                  | Stop retries; show support guidance.                                                                       |
| 502/503/504 or network during payment operation   | Unknown/retryable verification                   | Keep pending state and resume at the configured interval. Never label failed.                              |
| Status `FAILED`                                   | Terminal attempt                                 | Offer same-Order initiate retry.                                                                           |
| Status `EXPIRED`                                  | Terminal attempt                                 | Offer same-Order initiate retry.                                                                           |
| Amount or merchant ID differs from pending record | Integrity error                                  | Stop, show generic support message, and emit sanitized diagnostics without credentials/URL.                |

## 9. Polling strategy

1. Start with an immediate backend status call whenever `/payment/status` restores a valid recovery context.
2. For `CREATED` or `PENDING`, schedule the next request only after the current request settles, using `NEXT_PUBLIC_PHONEPE_POLL_INTERVAL_MS` (default 3000 ms).
3. Refuse duplicate controller starts so one mounted page owns at most one polling loop and one in-flight request.
4. When the document becomes hidden or the browser goes offline, cancel the timer and abort the active status request without changing payment state.
5. When visible and online again, preserve the original session deadline and schedule one normal-interval request. Do not fire an immediate reconnect burst or create a second timer.
6. Continue through transient request failures with a visible delay notice; never convert transport failure into payment failure.
7. Stop automatically on backend `COMPLETED`, `FAILED`, or `EXPIRED`.
8. Stop one automatic session after `NEXT_PUBLIC_PHONEPE_POLL_TIMEOUT_MS` (default 2 minutes) and offer a manual `Check again` action.
9. Abort the active Axios request and cancel its scheduled timeout when the component unmounts.
10. Reject recovery older than `NEXT_PUBLIC_PHONEPE_RECOVERY_MAX_AGE_MS` (default 24 hours), including implausibly future timestamps beyond five minutes of clock skew. Stale recovery cannot self-service retry.
11. Never poll PhonePe directly from the browser; only the backend route is authoritative.

### Production resilience policy

- Refresh, tab reopen, and browser restart restore the same Order/token context while recovery is fresh.
- Offline and hidden states retain recovery and payment state; reconnect/visibility only resumes the page-owned controller.
- Retry displays the existing Order plus approximate remaining recovery time, restores the same guest token, and uses a synchronous in-flight guard in addition to disabled/loading UI.
- Completed payment clears recovery and checkout state. Failed payment remains durable for retry. Expired/stale abandoned contexts clear only their matching recovery/token so they cannot authorize or shadow a later checkout.
- All timing values are public behavior configuration. No backend or PhonePe credential is exposed to the browser.

## 10. Affected components and file inventory

| File                                                                   | Status           | Responsibility                                                                                    |
| ---------------------------------------------------------------------- | ---------------- | ------------------------------------------------------------------------------------------------- |
| `src/types/order.ts`                                                   | F1 complete      | Includes backend-supported `phonepe` Order payment method.                                        |
| `src/types/payment.ts`                                                 | F1 complete, new | Exact five attempt states, initiate/status responses, and public payment error codes.             |
| `src/types/index.ts`                                                   | F1 complete      | Exports payment contracts.                                                                        |
| `src/services/api/endpoints.ts`                                        | F1 complete      | Initiate and encoded status helpers.                                                              |
| `src/services/api/types.ts`                                            | F1 complete      | Top-level `errorCode` payload support.                                                            |
| `src/services/api/errors.ts`                                           | F1 complete      | Preserves `errorCode`, message, and status while keeping `code`.                                  |
| `src/services/payment/payment.service.ts`                              | F1 complete, new | Initiate/status through shared Axios with the guest header and envelope unwrapping.               |
| `src/services/payment/index.ts`, `src/services/index.ts`               | F1 complete      | Service exports.                                                                                  |
| `src/services/order/order-access-token.storage.ts`                     | F4 complete      | Conditional token cleanup prevents abandoned recovery from deleting a newer token.                |
| `src/features/payment/store/payment.slice.ts`                          | F3 complete, new | Initiate/status state, return-page status actions, errors, and recovery projection.               |
| `src/features/payment/store/payment-recovery.storage.ts`               | F3 complete, new | Validated recovery record and exported safe identity/token validators.                            |
| `src/features/payment/store/index.ts`, `src/features/payment/index.ts` | F3 complete, new | Payment store, recovery, status mapping, and poller exports.                                      |
| `src/store/store.ts`, `src/store/provider.tsx`                         | F1 complete      | Registers, hydrates, and persists the payment recovery projection.                                |
| `src/config/env.ts`                                                    | F3 complete      | Public route/redirect plus poll interval, timeout, and recovery-age configuration.                |
| `tests/payment-regression.cjs`                                         | F2 complete, new | Mocked service, envelope, guest-header, error, Redux, and expanded recovery tests.                |
| `src/features/checkout/components/CheckoutModal.tsx`                   | F2 complete      | PhonePe option, locked handoff UX, same-Order retry, cart preservation, and redirect.             |
| `src/features/checkout/phonepe-checkout.ts`                            | F2 complete, new | Creates recovery state and enforces persistence-before-full-page-navigation ordering.             |
| `tests/phonepe-checkout-regression.cjs`                                | F2 complete, new | Mocked handoff, retry, persistence ordering, cart, COD, duplicate, and navigation safety.         |
| `src/features/checkout/components/CheckoutSuccess.tsx`                 | Unchanged        | Existing COD/partial-COD confirmation remains intact.                                             |
| `src/app/payment/status/page.tsx`                                      | F3 complete, new | Full-page return/resume route.                                                                    |
| `src/features/payment/components/PaymentStatusPage.tsx`                | F4 complete, new | Interruption restoration, visibility/offline lifecycle, isolated cleanup, and retry UX.           |
| `src/features/payment/payment-status.ts`                               | F3 complete, new | State presentation, safe fallback recovery, stale policy, and retry recovery.                     |
| `src/features/payment/payment-status.poller.ts`                        | F4 complete, new | Bounded polling with pause/resume, preserved timeout, deduplication, and abort cleanup.           |
| `tests/payment-status-regression.cjs`                                  | F3 complete, new | Five-state, refresh/reopen, missing/stale, polling, cleanup, and same-Order retry tests.          |
| `tests/payment-resilience-regression.cjs`                              | F4 complete, new | Restart, stale/token isolation, visibility, offline, timeout, transient failure, and retry tests. |
| `tests/checkout-browser.mjs`                                           | Existing         | General checkout browser harness; not part of the mocked PhonePe regression matrix.               |
| `docs/payments/FRONTEND_PAYMENT_MODULE.md`                             | F5 complete, new | Authoritative architecture, contracts, flow, state, cleanup, and implementation audit.            |
| `docs/payments/FRONTEND_GO_LIVE_GUIDE.md`                              | F5 complete, new | Deployment alignment, manual sandbox/production procedure, monitoring, and rollback.              |
| `docs/payments/FRONTEND_PHONEPE_CHECKLIST.md`                          | F5 complete, new | Concise checkout, payment, recovery, cleanup, and security QA checklist.                          |
| `README.md`                                                            | F5 complete      | Current payment feature, configuration, testing, and documentation entrypoint.                    |
| `docs/payments/FRONTEND_IMPLEMENTATION_LOG.md`                         | Complete         | Append-only F0-F5 implementation and verification record.                                         |

## 11. Final verification and rollout validation

### Automated

- Typecheck and lint.
- Existing checkout, discount, cart, product, and order workflow regression suites.
- Service contract tests asserting:
  - token header is mandatory on both payment calls;
  - no `Idempotency-Key` on payment calls;
  - encoded order-number status path;
  - envelope unwrapping and top-level `errorCode` preservation;
  - `tokenUrl` never enters storage.
- Poller tests for all five states, no overlap, hidden/offline pause, delayed resume, preserved timeout, abort/unmount cleanup, stale recovery, transient failure recovery, and manual retry foundations.
- Browser interception tests for full-page handoff, redirect reload, invalid checkout URL, initiation timeout, pending-to-completed, failed retry, and expired retry.
- Regression assertion that COD/partial-COD behavior and current discount quote reuse remain unchanged.

Phases F1-F4 completed comprehensive mocked service, handoff, state, interruption, restart, visibility, offline/reconnect, timeout-budget, cleanup-isolation, and retry-guard cases. Phase F5 reruns the complete matrix. Browser/provider sandbox validation remains a manual rollout task.

### Manual sandbox

- Exact production-origin storage continuity on provider return.
- Full-page navigation and same-origin return behavior on desktop and mobile browsers.
- Completed, failed, cancelled, expired, refresh-during-payment, back-button, duplicate-click, offline-return, and delayed-webhook cases.
- Verify backend Order becomes `confirmed/paid` only after canonical completion.
- Confirm no credential, `tokenUrl`, customer data, or provider details appear in console, URL, analytics, or screenshots.

## 12. Rollout and rollback plan

### Rollout

1. Completed in F1: add contracts, service, Redux/recovery storage, error parsing, and public configuration behind no visible UI.
2. Completed in F2: add the PhonePe option, same-Order retry, durable handoff state, and full-page redirect without an SDK or iframe.
3. Completed in F3: add the bounded poller, return route, recovery UX, canonical terminal handling, and mocked tests.
4. Completed in F4: add visibility/offline control, restart resilience, stale/expired isolation, retry safeguards, and resilience tests.
5. Completed in F5: reconcile the README/plan, publish the authoritative module guide, go-live guide, QA checklist, and final audit.
6. Configure and verify the backend redirect base for the exact deployed frontend origin.
7. Enable in sandbox/staging, complete the manual matrix, then enable production.
8. Monitor only sanitized counts/timings/error codes; never log tokens or checkout URLs.

### Rollback

- Remove or disable the PhonePe checkout option for new selections while leaving COD/partial COD untouched.
- Keep the return/status route and recovery UI deployed during rollback so already-created PhonePe Orders can still be verified or retried.
- Do not delete pending-payment records globally; clear a record only after terminal success, explicit abandonment after a terminal failure/expiry, or validated stale cleanup.
- Do not revert or mutate backend payment records and do not create replacement Orders for in-flight payments.
- A code rollback must retain compatibility with the existing `phonepe` value in historical Order responses so shared order rendering does not crash.

## 13. Out of scope for this plan

- Backend changes, refunds, admin payment operations, direct provider API calls from the browser, and handling card/UPI credentials.
- Treating a provider redirect as proof of payment.
- Adding payment secrets to Next.js environment variables.
- Reworking cart identity, discounts, product validation, or customization upload beyond the payment commit boundary.

## 14. Current conclusion

Phase F6 updates the public contract without changing gateway orchestration: customers choose Cash on Delivery, Partial COD, or UPI; both online methods continue through the PhonePe-backed full-page redirect; and recovery continues to reuse one Order and one guest token. Canonical `partially_paid` is terminal for Partial COD, and the UI uses only backend-provided `onlineAmount` and `codAmount`. Historical `phonepe` method values are read-only compatibility inputs mapped to UPI. Live sandbox validation, deployed URL/webhook alignment, observability sign-off, and controlled production rollout remain manual operational gates.

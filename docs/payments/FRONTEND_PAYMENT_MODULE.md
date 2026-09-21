# Frontend payment module

Status: authoritative frontend guide  
Last reconciled: 2026-09-20  
Source of truth: the implemented frontend under `src/`

The customer-facing payment methods are Cash on Delivery (`cod`), Partial COD (`partial_cod`), and UPI (`upi`). PhonePe is the backend gateway used for UPI collection; it is not a selectable payment method. The backend remains authoritative for pricing, payment allocation, payment status, reconciliation, and Order confirmation.

## Architecture

| Layer               | Live responsibility                                                                                                                                                                  |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `CheckoutModal`     | Preserves RHF/Zod validation and customization uploads, creates exactly one Order, and shows COD, Partial COD, and UPI in the existing selector.                                     |
| Order service       | Sends the selected public payment method to `POST /orders` with the existing Order idempotency behavior.                                                                             |
| Payment service     | Calls the backend PhonePe-named initiate/status routes through the centralized Axios client and supplies `X-Order-Access-Token`.                                                     |
| Redux payment slice | Tracks the active Order, provider-attempt state, canonical payment status, backend amount split, loading, polling time, and errors. The private redirect URL remains in memory only. |
| Recovery storage    | Stores the minimum same-Order recovery record needed across refresh, tab reopen, and browser restart. It never stores `tokenUrl` or provider credentials.                            |
| Status page         | Restores `/payment/status`, verifies against the backend, renders UPI/Partial COD outcomes, applies cleanup, and retries the existing Order.                                         |
| Page-scoped poller  | Runs one bounded, non-overlapping, abortable loop. It pauses while hidden/offline and resumes after the normal interval within the original timeout budget.                          |

The frontend contains no PhonePe SDK, direct provider API client, iframe, popup, or global background poller.

## Folder structure

### Payment module

| File                                                     | Purpose                                                                                                     |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `src/app/payment/status/page.tsx`                        | App Router entry point for payment return and recovery.                                                     |
| `src/features/payment/components/PaymentStatusPage.tsx`  | Backend-authoritative verification, Partial COD amount display, retry, cleanup, visibility, and network UX. |
| `src/features/payment/payment-display.ts`                | Central customer labels and read-only mapping of historical `phonepe` method values to UPI.                 |
| `src/features/payment/payment-status.ts`                 | Attempt-state presentation, canonical status presentation, recovery resolution/staleness, and retry reset.  |
| `src/features/payment/payment-status.poller.ts`          | Single page-owned poll loop with timeout, pause/resume, abort, and duplicate protection.                    |
| `src/features/payment/store/payment.slice.ts`            | Redux state, initiation/status actions, normalized errors, hydration, and recovery projection.              |
| `src/features/payment/store/payment-recovery.storage.ts` | Versioned recovery schema, validation, legacy migration, and read/write/clear helpers.                      |
| `src/features/payment/store/index.ts`                    | Payment store exports.                                                                                      |
| `src/features/payment/index.ts`                          | Public payment feature exports.                                                                             |
| `src/services/payment/payment.service.ts`                | Typed initiate/status methods through the shared Axios client.                                              |
| `src/services/payment/index.ts`                          | Payment service exports.                                                                                    |
| `src/types/payment.ts`                                   | Provider-attempt states, canonical payment statuses, response DTOs, and error codes.                        |

### Checkout and shared integration

| File                                                   | Payment responsibility                                                                                   |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| `src/features/checkout/components/CheckoutModal.tsx`   | COD, Partial COD, and UPI selection; Order boundary; locked redirect and same-Order initiation retry.    |
| `src/features/checkout/phonepe-checkout.ts`            | Technical gateway coordinator that builds recovery and guarantees persistence before full-page redirect. |
| `src/features/checkout/components/CheckoutSuccess.tsx` | Order payment label/status plus backend-provided Partial COD amount breakdown.                           |
| `src/services/order/order.service.ts`                  | Creates Orders with `Idempotency-Key` and optional retained guest token.                                 |
| `src/services/order/order-access-token.storage.ts`     | Stores guest access and conditionally clears only the token associated with abandoned recovery.          |
| `src/services/api/api.ts`                              | Central Axios base URL, timeout, Firebase attachment, and response interceptor.                          |
| `src/services/api/endpoints.ts`                        | Central `/orders` and PhonePe gateway route definitions.                                                 |
| `src/services/api/errors.ts`                           | Preserves backend `message`, HTTP `status`, and top-level `errorCode`, with legacy `code` compatibility. |
| `src/services/api/types.ts`                            | Shared success/error envelopes and abort options.                                                        |
| `src/config/env.ts`                                    | Public status route, redirect invariant, polling, timeout, and recovery-age settings.                    |
| `src/store/store.ts`                                   | Registers the payment reducer.                                                                           |
| `src/store/provider.tsx`                               | Hydrates recovery and persists the Redux recovery projection.                                            |
| `src/types/order.ts`                                   | Live Order method/status/amount contract and historical method compatibility.                            |
| `src/types/index.ts`, `src/services/index.ts`          | Root exports.                                                                                            |

Implementation audit note: the live frontend has no separate Order details or Order history payment-summary view. `CheckoutSuccess` and `/payment/status` are the implemented customer summary surfaces, and both use the shared F6 labels/backend amounts.

### Tests and operations

| File                                                 | Coverage                                                                                                        |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `tests/payment-regression.cjs`                       | Service headers/envelopes/errors, Redux transitions, recovery schema, and historical method migration.          |
| `tests/phonepe-checkout-regression.cjs`              | UPI/Partial COD selection, one-Order handoff, backend amount persistence, redirect safety, and retry.           |
| `tests/payment-status-regression.cjs`                | Attempt/canonical statuses, Partial COD presentation, restoration, timeout/unmount, and retry.                  |
| `tests/payment-resilience-regression.cjs`            | Restart, visibility, offline/reconnect, timeout preservation, cleanup isolation, and rapid-click guards.        |
| `tests/checkout-regression.cjs`                      | Existing checkout behavior.                                                                                     |
| `tests/checkout-discount-regression.cjs`             | Discount behavior around checkout.                                                                              |
| `tests/product-workflow-regression.cjs`              | Order summary labels, Partial COD backend amounts, historical compatibility, cart, products, and customization. |
| `docs/payments/FRONTEND_GO_LIVE_GUIDE.md`            | Deployment, sandbox, production, and rollback procedure.                                                        |
| `docs/payments/FRONTEND_PHONEPE_CHECKLIST.md`        | Concise manual QA checklist.                                                                                    |
| `docs/payments/FRONTEND_PHONEPE_INTEGRATION_PLAN.md` | Historical phases plus current F6 contract reconciliation.                                                      |
| `docs/payments/FRONTEND_IMPLEMENTATION_LOG.md`       | Append-only phase and verification history.                                                                     |

## API contracts

### Response envelope and errors

The shared response interceptor returns the Axios response; services read `response.data.data` from:

```ts
interface ApiResponse<T> {
  success: true;
  timestamp: string;
  data: T;
  message?: string;
  meta?: unknown;
}
```

Failures become `ApiError` with `message`, optional HTTP `status`, optional backend `errorCode`, legacy `code`, and sanitized `details`.

### `POST /orders`

Headers:

- `Idempotency-Key`: required UUID-v4 for the finalized Order body.
- `X-Order-Access-Token`: supplied only when an existing guest Order token is being reused.
- `Authorization`: never set by checkout code; the centralized interceptor may attach Firebase authentication.

Relevant request:

```ts
{
  customer: OrderCustomer;
  shipping: OrderAddress;
  billing?: OrderAddress;
  items: OrderItemRequest[];
  paymentMethod: "cod" | "partial_cod" | "upi";
  discountCode?: string;
  discountQuote?: string;
}
```

Relevant data response:

```ts
{
  order: {
    orderNumber: string;
    payment: {
      method: "cod" | "partial_cod" | "upi";
      status: "pending" | "partially_paid" | "paid" | "failed" | "refunded";
      onlineAmount: number; // integer INR rupees, backend calculated
      codAmount: number; // integer INR rupees, backend calculated
    }
    // pricing, items, addresses, timeline...
  }
  accessToken: string;
}
```

Partial COD is exactly 30% online and 70% on delivery by backend policy. The frontend never calculates either share; it displays `payment.onlineAmount` and `payment.codAmount` from the Order response.

The frontend may read an historical Order/recovery method value of `phonepe` and display it as UPI. It never sends `phonepe` in a new Order request.

### `POST /payments/phonepe/initiate`

The route retains its PhonePe name because PhonePe is the UPI gateway implementation.

Headers:

- `X-Order-Access-Token`: required and read from guest-token storage.
- No manual `Idempotency-Key`.
- No manual `Authorization`.

Body and data response:

```ts
// request
{
  orderNumber: string;
}

// data
{
  merchantOrderId: string;
  tokenUrl: string;
  amount: number; // integer INR paise
  currency: "INR";
  expireAt: string;
  state: "PENDING";
  paymentStatus: "pending" | "partially_paid" | "paid" | "failed" | "refunded";
}
```

`tokenUrl` remains in memory and is assigned to `window.location.href`. It is never logged, persisted, opened in a popup, or embedded.

### `GET /payments/phonepe/status/:orderNumber`

Headers:

- `X-Order-Access-Token`: required from the same Order recovery.
- No provider credentials or manually supplied Firebase header.

Data response:

```ts
{
  merchantOrderId: string;
  amount: number; // integer INR paise
  currency: "INR";
  expireAt?: string;
  state: "CREATED" | "PENDING" | "COMPLETED" | "FAILED" | "EXPIRED";
  paymentStatus: "pending" | "partially_paid" | "paid" | "failed" | "refunded";
}
```

Two related state domains are intentionally preserved:

| Domain                   | Values                                                    | Use                                           |
| ------------------------ | --------------------------------------------------------- | --------------------------------------------- |
| Gateway attempt state    | `CREATED`, `PENDING`, `COMPLETED`, `FAILED`, `EXPIRED`    | Polling lifecycle and attempt retry.          |
| Canonical payment status | `pending`, `partially_paid`, `paid`, `failed`, `refunded` | Customer payment meaning and Order summaries. |

`partially_paid` is terminal for a Partial COD online collection. The status page displays “30% Paid Successfully” and the backend-provided online/COD split. Redirect query parameters are identifiers at most and never evidence of payment.

### Retry contract

- Order creation may reuse its Order idempotency key only until the Order exists.
- Payment initiation and return-page retry reuse the same `orderNumber` and guest token.
- No recovery path calls `POST /orders`.
- Failed/expired attempts retain same-page context and initiate another attempt for the existing Order.

## Payment flow

```mermaid
sequenceDiagram
  actor Customer
  participant Checkout as CheckoutModal
  participant Orders as POST /orders
  participant Recovery as Redux + localStorage
  participant Payments as Backend payment routes
  participant Gateway as PhonePe PayPage
  participant Status as /payment/status

  Customer->>Checkout: Select COD, Partial COD, or UPI
  Checkout->>Checkout: Validate and upload customization
  Checkout->>Orders: Create exactly one Order
  Orders-->>Checkout: Order + guest token + backend amounts
  alt COD
    Checkout-->>Customer: Existing confirmation UI
  else Partial COD or UPI
    Checkout->>Recovery: Save Order/token/method/status/amount split
    Checkout->>Payments: POST /payments/phonepe/initiate
    Payments-->>Checkout: tokenUrl + attempt/payment status
    Checkout->>Recovery: Persist initiated recovery
    Checkout->>Gateway: Full-page redirect
    Gateway-->>Status: Return to frontend
    Status->>Recovery: Restore same Order/token
    loop Until terminal attempt or timeout
      Status->>Payments: GET /payments/phonepe/status/:orderNumber
      Payments-->>Status: Backend-authoritative statuses
    end
    Status-->>Customer: Paid, 30% paid, failed, expired, refunded, or guidance
  end
```

## Recovery flow

```mermaid
flowchart TD
  A[Open /payment/status] --> B{Fresh stored recovery?}
  B -->|No| C{Safe orderNumber plus stored guest token?}
  C -->|No| M[Show recovery unavailable]
  B -->|Yes| V
  C -->|Yes| V{Visible and online?}
  V -->|No| P[Pause and retain original deadline]
  P --> V
  V -->|Yes| Q[Query backend status]
  Q -->|CREATED or PENDING| W[Persist and wait configured interval]
  W --> V
  Q -->|Temporary failure| W
  Q -->|COMPLETED + paid| S[UPI success cleanup]
  Q -->|COMPLETED + partially_paid| PC[Show backend 30/70 amounts and cleanup]
  Q -->|COMPLETED + refunded| RF[Show refunded status and cleanup]
  Q -->|FAILED| F[Preserve same-Order retry context]
  Q -->|EXPIRED| E[Clear durable abandoned recovery safely]
  F --> R[Initiate existing Order]
  E --> R
```

- Refresh, tab reopen, and browser restart restore `hhk.phonepe.payment.v1` while it is fresh.
- Historical recovery records with `paymentMethod: "phonepe"` migrate to `upi` on read.
- Stored Partial COD amounts are copied from the backend Order response; absent historical amounts are shown as unavailable, never reconstructed locally.
- Hidden/offline polling pauses and resumes after the configured interval without a burst.
- Temporary request failures are nonterminal. Timeout never implies success or failure.

## State management and cleanup

Redux and recovery retain `orderNumber`, `merchantOrderId`, gateway `state`, canonical `paymentStatus`, `paymentMethod`, backend `onlineAmount`/`codAmount`, polling time, recovery timestamp, and guest token. Redux alone may hold the temporary redirect URL.

| Outcome                                            | Recovery                 | Guest token                     | Cart/draft/discount                | Redux payment                            |
| -------------------------------------------------- | ------------------------ | ------------------------------- | ---------------------------------- | ---------------------------------------- |
| Full UPI `paid` / attempt `COMPLETED`              | Cleared                  | Retained for guest Order access | Existing completion cleanup        | Cleared                                  |
| Partial COD `partially_paid` / attempt `COMPLETED` | Cleared                  | Retained for guest Order access | Existing completion cleanup        | Cleared                                  |
| `failed` / attempt `FAILED`                        | Preserved for retry      | Preserved                       | Preserved                          | Retains terminal context                 |
| Attempt `EXPIRED`                                  | Cleared durably          | Matching token cleared          | Preserved                          | Cleared; same page retains retry context |
| Canonical `refunded` / completed attempt           | Cleared                  | Retained for Order access       | Completion cleanup already applies | Cleared                                  |
| Stale recovery                                     | Cleared with explanation | Matching token cleared          | Preserved                          | Cleared                                  |
| Temporary network/backend failure                  | Preserved                | Preserved                       | Preserved                          | Error exposed; polling can recover       |

The guest token and recovery are same-origin browser credentials. Never put them in URLs, provider data, logs, analytics, or screenshots.

## Loading and error states

- Online checkout uses the existing spinner and locked controls with “Redirecting to UPI...”.
- Initiation failure offers `Retry Payment` and `Cancel`; retry reuses the existing Order.
- The status page uses “Verifying your UPI payment”, distinct waiting/processing/timeout/offline messages, and a disabled retry while work is active.
- Partial COD completion shows “30% Paid Successfully”, `Paid Online`, and `Pay on Delivery` using backend amounts.
- Stale or missing recovery explains the limitation and routes the customer back without creating another Order.

## Explicitly out of scope

- PhonePe SDK integration.
- Iframe or browser-popup checkout.
- Direct browser calls to PhonePe APIs.
- Refund UI or automated frontend refunds.
- Admin payment operations.
- Treating redirect parameters as proof of payment.
- Storing provider credentials or private checkout URLs.
- Global background polling.

Refunds are handled through the PhonePe Merchant Dashboard and backend operational process.

# Frontend UPI and Partial COD go-live guide

Status: deployment handover  
Last reconciled: 2026-09-20

UPI and the 30% online portion of Partial COD use PhonePe as the backend gateway. Customers see UPI, Partial COD, and Cash on Delivery; the technical backend routes retain `/payments/phonepe/*`.

## Release invariants

- Checkout sends only `cod`, `partial_cod`, or `upi` to new Orders.
- Partial COD collects exactly 30% online and leaves 70% for delivery; the frontend displays backend amounts and never recalculates them.
- UPI and Partial COD create one Order before initiation and reuse that Order on retry.
- Provider checkout is a full-page redirect to the backend-returned `tokenUrl`.
- `/payment/status` trusts only backend reconciliation.
- `partially_paid` is a terminal successful payment status for Partial COD.
- No PhonePe secret is present in the frontend configuration.

## Before deployment

### Frontend environment

```env
NEXT_PUBLIC_API_URL=https://api.example.com
NEXT_PUBLIC_API_TIMEOUT_MS=15000
NEXT_PUBLIC_PHONEPE_STATUS_ROUTE=/payment/status
NEXT_PUBLIC_PHONEPE_REDIRECT_BEHAVIOR=full-page
NEXT_PUBLIC_PHONEPE_POLL_INTERVAL_MS=3000
NEXT_PUBLIC_PHONEPE_POLL_TIMEOUT_MS=120000
NEXT_PUBLIC_PHONEPE_RECOVERY_MAX_AGE_MS=86400000
```

Only `NEXT_PUBLIC_API_URL` is required by code; the other values have validated defaults. The status route and redirect behavior are implementation invariants, not feature switches. All `NEXT_PUBLIC_*` values are browser-visible: never add PhonePe credentials, webhook credentials, guest tokens, or checkout URLs.

### Frontend/backend alignment

1. Record the final HTTPS frontend origin.
2. Set backend `PHONEPE_REDIRECT_URL_BASE` to `<frontend origin>/payment/status`.
3. Point `NEXT_PUBLIC_API_URL` to the matching backend environment.
4. Confirm backend CORS permits the frontend origin.
5. Confirm `/payment/status` survives direct load and refresh through the CDN/router.
6. Keep the same frontend origin through provider checkout so recovery and guest-token storage remain available.
7. Confirm the live backend accepts `cod`, `partial_cod`, and `upi`, and returns `payment.status`, `payment.onlineAmount`, and `payment.codAmount` from `POST /orders`.

### Webhook relationship

PhonePe calls the backend, never the frontend:

```http
POST /payments/phonepe/webhook
```

The operator must validate the correct PhonePe environment, public backend HTTPS URL, signature/authentication configuration, and reconciliation process. Browser return and webhook ordering are independent; the frontend continues querying the backend either way.

### Release artifact checks

Run from the frontend root:

```powershell
npm ci
npm run typecheck
npm run build
npx eslint src/types/payment.ts src/types/order.ts src/features/payment src/features/checkout/components/CheckoutModal.tsx src/features/checkout/components/CheckoutSuccess.tsx src/features/checkout/phonepe-checkout.ts src/services/payment src/config/env.ts
node tests/payment-regression.cjs
node tests/phonepe-checkout-regression.cjs
node tests/payment-status-regression.cjs
node tests/payment-resilience-regression.cjs
node tests/checkout-regression.cjs
node tests/checkout-discount-regression.cjs
node tests/product-workflow-regression.cjs
git diff --check
```

Do not promote a frontend artifact built against a sandbox API URL.

## Sandbox checklist

Record the browser/device, artifact, frontend URL, backend URL, Order number, timestamp, selected method, and canonical backend result. Never record guest tokens or checkout URLs.

### Checkout methods

1. Confirm the selector shows Cash on Delivery, Partial COD (30% online, 70% on delivery), and UPI.
2. Confirm it never exposes PhonePe as a customer payment method.
3. Place one COD Order and verify the existing confirmation path.
4. Place one UPI Order and confirm exactly one `POST /orders`, one `POST /payments/phonepe/initiate`, full-page redirect, backend polling, and `paid` completion.
5. Place one Partial COD Order and confirm the same one-Order redirect flow.
6. Verify the Partial COD helper states: “Pay 30% now using UPI. The remaining 70% will be collected on delivery.”
7. Verify the completed Partial COD page shows “30% Paid Successfully”, `Paid Online`, and `Pay on Delivery` from backend values and reaches canonical `partially_paid`.

### Request/security checks

- `POST /orders` has one stable `Idempotency-Key` for the finalized body.
- Initiate/status have `X-Order-Access-Token`; they do not manually send `Idempotency-Key` or `Authorization`.
- Browser status traffic targets `NEXT_PUBLIC_API_URL`, never a PhonePe host.
- Redirect is full-page with no popup, iframe, or SDK.
- `tokenUrl` is absent from local storage, persisted Redux, logs, analytics, and URLs.
- Guest token is absent from URLs, provider data, logs, analytics, and screenshots.

### Outcome/recovery matrix

- `pending`: waiting/processing UI continues bounded polling.
- `partially_paid`: Partial COD terminal success and backend amount split.
- `paid`: UPI terminal success.
- `failed`: failure UI preserves same-Order retry context.
- `refunded`: customer-facing refunded status; no frontend refund action.
- Provider attempt `EXPIRED`: expiry UI allows same-page retry of the existing Order.
- Refresh, tab reopen, and browser restart within the recovery window restore the same Order/token.
- Hidden tab pauses polling; visible resume waits one interval and causes no burst.
- Offline mode preserves recovery; reconnect resumes once.
- Temporary timeout/5xx stays nonterminal and can recover.
- Stale recovery explains expiry and clears only matching recovery/token data.
- Rapid submit/retry clicks produce one in-flight request and no replacement Order.
- Historical `phonepe` Order/recovery data displays as UPI and is never sent in a new request.

Do not promote until UPI, Partial COD, COD, and the high-risk recovery cases pass on desktop and mobile.

## Production checklist

Repeat the sandbox matrix against production configuration.

- [ ] Production artifact uses production `NEXT_PUBLIC_API_URL`.
- [ ] Frontend HTTPS origin and certificate are final.
- [ ] Backend `PHONEPE_REDIRECT_URL_BASE` exactly matches `<frontend>/payment/status`.
- [ ] PhonePe live webhook targets backend `/payments/phonepe/webhook`.
- [ ] Backend credentials, provider mode, webhook authentication, indexes, and monitoring passed the backend runbook.
- [ ] `/payment/status` survives direct load and refresh.
- [ ] Monitoring excludes guest tokens, `tokenUrl`, customer addresses, and provider credentials.
- [ ] A recovery-preserving rollback artifact/procedure is ready.
- [ ] One low-value UPI payment reaches canonical `paid`.
- [ ] One low-value Partial COD payment reaches canonical `partially_paid` and displays the backend 30/70 amounts.
- [ ] COD is unchanged.
- [ ] Failure/expiry retry reuses the original Order.

Monitor sanitized aggregates: Order creation versus initiation counts, method/status distribution, payment `errorCode` counts, time to terminal status, timeouts, stale/missing recovery, and same-Order retries.

## Rollback

### Frontend deployment rollback

There is no runtime UPI feature flag. Use a known-good artifact that:

- prevents new UPI/Partial COD initiation if payment traffic must stop;
- keeps COD available;
- preserves `/payment/status`, status service, and recovery long enough for in-flight Orders to resolve;
- can read historical `phonepe` method values as UPI;
- does not reintroduce `phonepe` as a new Order method.

Never deploy a pre-payment build that removes `/payment/status` while provider attempts may still return.

### Redirect rollback

- Keep `PHONEPE_REDIRECT_URL_BASE` pointed at a compatible deployed status page through the provider attempt and recovery windows.
- Preserve the old origin/status route during an origin migration.
- Never place tokens or success flags in an emergency return URL.
- Keep the webhook backend-only.

### Recovery cleanup

- Do not mass-delete recovery first.
- `paid` and `partially_paid` completion cleanup is automatic after backend attempt `COMPLETED`.
- Failed context remains available for same-Order retry.
- Expired/stale context uses matching-token isolation.
- Record only the non-sensitive Order number before asking a customer to clear site data.
- Never create a replacement Order merely because browser recovery is unavailable.

## Remaining manual deployment tasks

- Supply and verify production frontend/backend URLs.
- Configure `PHONEPE_REDIRECT_URL_BASE` exactly.
- Register and validate the backend webhook in the correct PhonePe environment.
- Confirm the deployed backend returns the canonical method/status/amount contract.
- Verify CDN/router direct loads for `/payment/status`.
- Prepare the recovery-preserving rollback procedure.
- Complete sandbox sign-off, then controlled production validation.

## First real sandbox test

Perform one low-value Partial COD checkout from a clean browser session. Verify one Order with method `partial_cod`, backend-provided 30%/70% amounts, one initiation, full-page redirect, return to `/payment/status`, backend polling to attempt `COMPLETED` with canonical `partially_paid`, the exact two amounts in the UI, and correct cleanup. Then smoke-test a full UPI payment and COD.

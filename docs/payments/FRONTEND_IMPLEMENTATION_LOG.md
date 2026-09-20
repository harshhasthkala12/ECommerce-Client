# Frontend PhonePe implementation log

This file is append-only.

- Add each phase as a new dated section at the end of the file.
- Do not edit, reorder, squash, or delete earlier entries, even when a later phase supersedes a decision.
- Corrections must be recorded as a new entry that references the superseded entry.
- Every later phase must record files modified, reasons, verification, tests, and blockers.
- Never paste access tokens, PhonePe checkout URLs, credentials, customer data, or other secrets into this log.

## Entry template for later phases

```md
## Phase <ID> — <title>

Date: YYYY-MM-DD  
Status: complete | partial | blocked

### Files modified

- `path/to/file`: concise description

### Reasons

- Why the changes were required and which contract/decision they implement.

### Verification

- Source/runtime checks performed and their results.

### Tests

- Command or manual scenario: pass/fail/not run, with a concise reason.

### Blockers and follow-ups

- `None`, or explicit owner/action needed.
```

## Phase F0 — Read-only audit and integration plan

Date: 2026-09-19  
Status: complete

### Files modified

- `docs/payments/FRONTEND_PHONEPE_INTEGRATION_PLAN.md`: created the source-backed frontend audit, API contract, architecture, UI/error/loading states, polling strategy, affected-file inventory, verification plan, and rollback plan.
- `docs/payments/FRONTEND_IMPLEMENTATION_LOG.md`: created this append-only phase record and the mandatory template for later phases.

No application or backend files were modified.

### Reasons

- Establish the verified baseline before changing checkout behavior.
- Separate historical frontend documentation from the current frontend and NestJS contracts.
- Record the recovery, authorization, redirect, cart commit, and canonical-status decisions required for safe PhonePe implementation.

### Verification

- Inspected the current checkout modal, success component, discount flow, cart reducer/identity/storage/provider, order service/types/storage, shared Axios client/error parser/endpoints, App Router inventory, and checkout/order tests.
- Inspected the sibling backend payment/order controllers, DTOs, mapper, services, repositories, schemas, enums, constants, global validation, response interceptor, exception filter, environment validation, module registration, and relevant source-level tests.
- Verified `POST /orders`, `POST /payments/phonepe/initiate`, and `GET /payments/phonepe/status/:orderNumber` exist and are registered.
- Verified order creation alone requires `Idempotency-Key`; both PhonePe customer routes require `X-Order-Access-Token`; all success responses use `{ success, timestamp, data }`; errors use top-level `errorCode`.
- Verified PhonePe attempt states are `CREATED`, `PENDING`, `COMPLETED`, `FAILED`, and `EXPIRED`; only the last three are terminal.
- Verified the backend appends `orderNumber` to its configured redirect base and that the repository-local backend `.env` does not currently contain `PHONEPE_REDIRECT_URL_BASE`.
- Cross-checked the browser PayPage handoff and callback semantics against current official PhonePe Standard Checkout documentation.
- Confirmed the frontend currently has no PhonePe route, service, type, SDK integration, pending-payment storage, or status poller.

### Tests

- No application tests were required to create the audit documents.
- Documentation formatting and repository diff checks are recorded in the final F0 handoff after they run.
- No live payment, deployed backend, database, Firebase Storage, or PhonePe sandbox transaction was executed in F0.

### Blockers and follow-ups

- Confirm/inject `PHONEPE_REDIRECT_URL_BASE` as the exact deployed frontend return URL before browser integration testing.
- Fix shared API error parsing so the backend's top-level `errorCode` is preserved.
- Decide/confirm the proposed same-origin `/payment/status` route and iframe-primary approach before enabling the feature.
- Preserve pre-existing working-tree changes in checkout, pricing, API, order types/services, and tests during later implementation.

## Phase F0 verification addendum

Date: 2026-09-19  
Status: complete

### Files modified

- `docs/payments/FRONTEND_IMPLEMENTATION_LOG.md`: appended final F0 verification results.

### Reasons

- Preserve the checks performed after the initial F0 entry without rewriting that entry.

### Verification

- `npx prettier --check docs/payments/FRONTEND_PHONEPE_INTEGRATION_PLAN.md docs/payments/FRONTEND_IMPLEMENTATION_LOG.md`: passed after mechanically formatting the plan.
- `git diff --check -- docs/payments`: passed.
- `git status --short -- docs/payments`: only the new `docs/payments/` directory is untracked; no application/backend file was changed by F0.

### Tests

- `node tests/checkout-regression.cjs`: 10/10 passed.
- `node tests/checkout-discount-regression.cjs`: 14/14 passed (the file also loads the shared checkout regression harness).
- `node tests/product-workflow-regression.cjs`: 33/33 passed (the file also loads the shared checkout regression harness).
- A single `node --test` invocation over all three files could not spawn workers in the managed environment (`EPERM`); running each test file directly completed successfully.
- Live PhonePe sandbox/deployed-backend testing: not run; out of scope for Phase F0.

### Blockers and follow-ups

- No additional blocker was found by the frontend regression suites.
- The redirect configuration, API error-code parsing, and shared dirty-file cautions from the original F0 entry remain open for implementation.

## Phase F1 — PhonePe frontend service layer

Date: 2026-09-19  
Status: complete

### Files added

- `src/types/payment.ts`: exact live PhonePe attempt states, initiate/status responses, paise documentation, and public payment error-code union.
- `src/services/payment/payment.service.ts`: guest-authorized initiate/status calls through the centralized Axios client.
- `src/services/payment/index.ts`: payment service barrel.
- `src/features/payment/store/payment.slice.ts`: async initiate/status Redux actions, in-memory redirect URL, loading/error state, status timestamps, hydration, and recovery selector.
- `src/features/payment/store/payment-recovery.storage.ts`: validated versioned local recovery storage that excludes the private checkout URL and removes completed recovery.
- `src/features/payment/store/index.ts`: payment store exports.
- `src/features/payment/index.ts`: payment feature exports.
- `tests/payment-regression.cjs`: mocked payment service, API error, Redux, and recovery tests.

### Files modified

- `src/types/order.ts`: added the backend-supported `phonepe` payment method without enabling it in checkout.
- `src/types/index.ts`: exported payment contracts.
- `src/services/api/endpoints.ts`: added initiate and encoded status paths.
- `src/services/api/types.ts`: added top-level `errorCode` to the error envelope type.
- `src/services/api/errors.ts`: exposed `ApiError.errorCode` and retained `ApiError.code` as a compatibility alias.
- `src/services/index.ts`: exported the payment service.
- `src/config/env.ts`: added public status-route, full-page redirect behavior, and polling-interval configuration with safe defaults/validation.
- `src/store/store.ts`: registered the payment reducer in the existing store.
- `src/store/provider.tsx`: hydrated and persisted only the payment recovery projection alongside the existing cart lifecycle.
- `docs/payments/FRONTEND_PHONEPE_INTEGRATION_PLAN.md`: marked F1 complete, recorded configuration and file status, and replaced the F0 iframe proposal with the approved future full-page redirect architecture.
- `docs/payments/FRONTEND_IMPLEMENTATION_LOG.md`: appended this F1 record.

`CheckoutModal`, `CheckoutSuccess`, cart behavior, order creation behavior, and all backend files were left unchanged by F1.

### API decisions

- `initiatePhonePePayment(orderNumber)` posts only `{ orderNumber }` to `/payments/phonepe/initiate`.
- `getPhonePePaymentStatus(orderNumber)` gets the encoded `/payments/phonepe/status/:orderNumber` path.
- Both calls read the existing order access token and send `X-Order-Access-Token` explicitly.
- Neither call sends `Idempotency-Key` or manually supplies `Authorization`; the centralized Axios interceptor remains responsible for optional Firebase bearer auth.
- Both functions unwrap exactly one `{ success, timestamp, data }` response envelope and return typed `data`.
- A missing guest token fails locally with status 401 before transport rather than issuing a knowingly unauthorized payment request.

### Redux and recovery decisions

- Redux stores `orderNumber`, `merchantOrderId`, exact PhonePe attempt state, private redirect URL, last poll time, loading, and normalized error state.
- The private `tokenUrl` exists only in memory and is cleared on a canonical `COMPLETED` status.
- Local storage key `hhk.phonepe.payment.v1` contains only `orderNumber`, `merchantOrderId`, state, and last poll time.
- Loading, errors, the checkout URL, guest token, customer data, amounts, and claimed results are not persisted in the recovery record.
- Completed payment state produces a null recovery projection, causing the provider subscription to remove the stored record.
- Failed/expired/pending recovery remains available for a later same-Order retry flow.

### Error handling

- Backend top-level `errorCode` now has first precedence.
- Legacy nested `error.code`, legacy top-level `code`, array messages, transport codes, cancellation detection, and existing `ApiError` identity behavior remain supported.
- Payment thunks retain message, HTTP status, and error code without placing raw Axios/provider objects in Redux.

### Environment configuration

- `NEXT_PUBLIC_PHONEPE_STATUS_ROUTE` defaults to `/payment/status` and must be a root-relative path without a query or fragment.
- `NEXT_PUBLIC_PHONEPE_REDIRECT_BEHAVIOR` defaults to and currently permits only `full-page`.
- `NEXT_PUBLIC_PHONEPE_POLL_INTERVAL_MS` defaults to 3000 ms.
- No backend or provider credential was added to frontend configuration.

### Verification

- Confirmed the payment service uses the existing Axios client, envelope, token storage, and endpoint registry.
- Confirmed no PhonePe SDK, iframe, redirect call, payment route UI, or checkout behavior was added.
- Confirmed `tokenUrl` is excluded from the persisted recovery shape.
- Targeted Prettier and ESLint checks passed for all F1 source/test files.
- `git diff --check` and final documentation formatting checks are recorded in the Phase F1 verification addendum below.

### Tests

- `npm run typecheck`: passed.
- `node tests/payment-regression.cjs`: 13/13 passed.
- `node tests/checkout-regression.cjs`: 10/10 passed.
- `node tests/checkout-discount-regression.cjs`: 14/14 passed.
- `node tests/product-workflow-regression.cjs`: 33/33 passed.
- `npm run build`: passed after network permission allowed the existing `next/font` Google Font downloads; compilation, TypeScript, page-data collection, and all 20 static pages completed.
- Live PhonePe calls: not run; all payment transport/provider behavior was mocked as required.

### Blockers and follow-ups

- No F1 code blocker remains.
- The deployed backend still needs `PHONEPE_REDIRECT_URL_BASE` configured to the exact frontend return URL before end-to-end testing.
- Checkout integration, full-page navigation, return-route UI, and active polling are intentionally deferred pending Phase F2 approval.
- Pre-existing working-tree changes remain present and must continue to be preserved.

## Phase F1 verification addendum

Date: 2026-09-19  
Status: complete

### Files modified

- `docs/payments/FRONTEND_IMPLEMENTATION_LOG.md`: appended the final F1 repository-boundary and documentation verification results.

### Reasons

- Record checks completed after the main F1 entry while preserving the append-only history.

### Verification

- `npx prettier --check` over every F1 source, test, and payment documentation file: passed.
- `git diff --check`: passed for the full frontend working tree.
- `git -C ../server status --short`: clean; no backend file was modified.
- Source inspection confirmed no PhonePe SDK, iframe, browser navigation call, payment UI route, or checkout-modal integration was introduced in F1.
- The existing unrelated frontend working-tree changes remain present and were not discarded or attributed to F1.

### Tests

- No source changed after the successful TypeScript, build, targeted lint, payment, and checkout-regression runs recorded in the main F1 entry.
- No live PhonePe request was made.

### Blockers and follow-ups

- No additional F1 blocker was found.
- Phase F2 remains gated on explicit approval and deployed redirect-base configuration remains an integration prerequisite.

## Phase F2 — Checkout to PhonePe redirect

Date: 2026-09-19  
Status: complete

### Files added

- `src/features/checkout/phonepe-checkout.ts`: creates the redirect-recovery record and guarantees initiated recovery is persisted before full-page navigation.
- `tests/phonepe-checkout-regression.cjs`: mocked checkout-handoff, redirect ordering, failure/retry, cart-preservation, duplicate-order, and popup/iframe safety tests.

### Files modified

- `src/features/checkout/components/CheckoutModal.tsx`: added PhonePe to the existing RHF/Zod selector and implemented order-to-initiation handoff, locked loading UI, same-Order retry, Cancel, and `window.location.href` navigation.
- `src/features/payment/store/payment.slice.ts`: added the recovery preparation action and retained payment method, timestamp, and guest token through hydration/initiation.
- `src/features/payment/store/payment-recovery.storage.ts`: expanded the validated recovery record with `paymentMethod`, `timestamp`, and the Order guest token while continuing to exclude `tokenUrl`.
- `tests/payment-regression.cjs`: updated Redux and persistence assertions for the Phase F2 recovery contract.
- `docs/payments/FRONTEND_PHONEPE_INTEGRATION_PLAN.md`: marked F2 complete and documented the implemented redirect, loading, retry, cart, and recovery behavior.
- `docs/payments/FRONTEND_IMPLEMENTATION_LOG.md`: appended this Phase F2 record.

`CheckoutSuccess`, the order service, cart reducers/storage, customization/upload code, API client/interceptors, and all backend files were not modified in Phase F2.

### Redirect decisions

- The backend-provided private `tokenUrl` remains in Redux memory only and is assigned directly to `window.location.href`.
- Recovery is explicitly written before navigation; no popup, `window.open`, iframe, or PhonePe SDK is used.
- The existing synchronous `inFlight` lock remains engaged after successful handoff so controls, Escape, backdrop close, submit, and retry cannot race navigation.
- Phase F2 does not create a payment return page and does not poll payment status.

### Recovery decisions

- Immediately after one successful PhonePe Order creation, the frontend saves the returned Order access token through the existing guest-token storage.
- Recovery stores `orderNumber`, nullable `merchantOrderId`, nullable backend payment state, `lastPollTime`, `paymentMethod: "phonepe"`, creation timestamp, and the same Order guest token.
- The initial pre-initiation state is `null`; the backend initiation response supplies the canonical attempt state and merchant order ID.
- `tokenUrl`, provider credentials/details, customer/address data, and payment claims are never persisted.
- PhonePe initiation failure retains the cart, checkout draft, discount, guest token, and recovery record. Retry calls initiation for the recorded Order and never calls `POST /orders` again.

### UX decisions

- PhonePe is a third option in the existing payment selector; COD and partial-COD retain the existing UI and success path.
- The PhonePe idle submit label is `Pay with PhonePe`.
- During initiation/handoff the modal shows the existing spinner style with `Redirecting to PhonePe...`, disables checkout controls, and blocks closing.
- Initiation failure replaces the handoff state with `Retry Payment` and `Cancel`; Cancel closes the modal without clearing cart/recovery, and reopening retains the retry state for the mounted session.
- The cart is not committed or cleared on PhonePe Order creation or initiation. Canonical completion handling remains deferred to Phase F3.

### Verification

- `npm run typecheck`: passed.
- Targeted ESLint over all F2 source and test files: passed with no output.
- Production build: passed after network access allowed the existing `next/font` Google Font downloads; TypeScript and all 20 static pages completed.
- Source/test safety checks confirm exactly one checkout Order creation call, persistence-before-redirect ordering, no popup, no iframe, and no SDK.
- `git diff --check`, documentation formatting, backend worktree, and final post-documentation checks are recorded in the Phase F2 verification addendum.

### Tests

- `node tests/payment-regression.cjs`: 13/13 passed.
- `node tests/phonepe-checkout-regression.cjs`: 5/5 passed.
- `node tests/checkout-regression.cjs`: 10/10 passed.
- `node tests/checkout-discount-regression.cjs`: 14/14 passed.
- `node tests/product-workflow-regression.cjs`: 33/33 passed.
- Live PhonePe calls and sandbox transactions: not run; provider transport and navigation were mocked as required.

### Blockers and follow-ups

- No F2 code blocker remains.
- The deployed backend must provide the exact frontend return URL through `PHONEPE_REDIRECT_URL_BASE` before an end-to-end transaction.
- The return/status page, canonical polling, terminal result UI, and cart commit after confirmed payment remain deferred pending Phase F3 approval.
- Pre-existing frontend working-tree changes remain present and must continue to be preserved.

## Phase F2 verification addendum

Date: 2026-09-19  
Status: complete

### Files modified

- `docs/payments/FRONTEND_IMPLEMENTATION_LOG.md`: appended final post-build, formatting, and repository-boundary results.

### Reasons

- Preserve final verification performed after the main F2 entry without rewriting earlier phase history.

### Verification

- Final `npm run typecheck`: passed.
- Final targeted ESLint: passed with no findings.
- Final `npm run build`: passed; compilation, TypeScript, page-data collection, and 20/20 static pages completed.
- Final targeted Prettier check: passed.
- Final `git diff --check`: passed.
- `git -C ../server status --short`: clean; no backend file was modified.
- Source inspection confirmed no popup, iframe, PhonePe SDK, payment status page, polling invocation, or live provider call was added.
- The existing F1 status thunk remains available but is not invoked by checkout in Phase F2.

### Tests

- Final payment tests: 13/13 passed.
- Final PhonePe checkout tests: 5/5 passed.
- Final checkout regressions: 10/10 passed.
- Final checkout-discount regressions: 14/14 passed.
- Final product workflow regressions: 33/33 passed.

### Blockers and follow-ups

- No additional F2 blocker was found.
- Phase F3 remains gated on explicit approval; deployed backend redirect-base configuration remains an end-to-end prerequisite.

## Phase F3 — Payment status and recovery

Date: 2026-09-19  
Status: complete

### Files added

- `src/app/payment/status/page.tsx`: the sole frontend landing route for the backend-configured PhonePe return URL.
- `src/features/payment/components/PaymentStatusPage.tsx`: recovery restoration, canonical backend verification, five-state UX, completion cleanup, manual checking, and same-Order retry.
- `src/features/payment/payment-status.ts`: pure state presentation, safe URL fallback, stale-recovery policy, terminal classification, and retry-state construction.
- `src/features/payment/payment-status.poller.ts`: immediate, bounded, single-flight status polling with timeout and abortable unmount cleanup.
- `tests/payment-status-regression.cjs`: mocked state, recovery, polling lifecycle, safety, cart cleanup, and retry tests.

### Files modified

- `src/config/env.ts`: added public polling-timeout and recovery-maximum-age configuration.
- `src/features/payment/store/payment.slice.ts`: added normalized return-page status actions while preserving the existing initiation/status thunks.
- `src/features/payment/store/payment-recovery.storage.ts`: exported the exact order-number and guest-token validators used by safe return recovery.
- `src/features/payment/index.ts`: exported status-domain and poller APIs.
- `docs/payments/FRONTEND_PHONEPE_INTEGRATION_PLAN.md`: marked F3 complete and documented the implemented status, polling, recovery, retry, and cleanup architecture.
- `docs/payments/FRONTEND_IMPLEMENTATION_LOG.md`: appended this Phase F3 record.

Checkout payment initiation, `CheckoutModal`, the payment service contract, Order creation, and all backend files were not modified in Phase F3.

### Polling decisions

- `/payment/status` makes an immediate backend status request after valid recovery restoration.
- `CREATED` and `PENDING` schedule another request only after the current request settles, using `NEXT_PUBLIC_PHONEPE_POLL_INTERVAL_MS` (default 3000 ms).
- A controller refuses duplicate starts, owns at most one request/timer, stops on `COMPLETED`, `FAILED`, or `EXPIRED`, and aborts Axios plus clears its timer on unmount.
- One automatic session stops after `NEXT_PUBLIC_PHONEPE_POLL_TIMEOUT_MS` (default 120000 ms) and exposes `Check again` without assuming a result.
- Transient request errors remain non-terminal and continue at the configured interval with a visible delay notice.
- There is no global/background poller and no direct browser call to PhonePe status.

### Recovery decisions

- Durable recovery is authoritative for identity and token restoration after refresh or reopening a tab.
- When recovery is missing, a syntactically valid URL `orderNumber` may be used only as an identifier and only when the existing guest-token store can authorize backend verification.
- Stored recovery wins over conflicting redirect parameters. No URL result, status, success, or provider code is read as payment truth.
- Recovery older than `NEXT_PUBLIC_PHONEPE_RECOVERY_MAX_AGE_MS` (default 24 hours), or implausibly future-dated beyond five minutes, is stale and cannot self-service retry.
- Missing or stale recovery renders a graceful explanation instead of throwing or issuing an unauthorized request.

### UX and cleanup decisions

- `PENDING` shows `Waiting for payment confirmation...`; `CREATED` shows `Payment is still being processed.` and both continue polling.
- `COMPLETED` alone shows `Payment confirmed.` / `Order confirmed`, converts the backend paise amount once for display, clears payment recovery/slice, and completes the retained checkout cleanup.
- The live F2 implementation retained the cart before redirect. F3 therefore clears cart, checkout draft, discount session, and associated product customization through the existing store lifecycle only after canonical `COMPLETED`.
- `FAILED` and `EXPIRED` preserve cart/recovery and expose `Retry Payment`. Retry resets the attempt window, restores the same guest token, calls initiation for the same `orderNumber`, and never creates another Order.
- Retry is not available while polling or while another retry is running.

### Verification

- Targeted ESLint over every F3 source/test file: passed with no findings.
- Production build: passed; `/payment/status` was statically generated and all 21 static pages completed.
- TypeScript, final formatting, diff, repository-boundary checks, and final reruns are recorded in the Phase F3 verification addendum.

### Tests

- `node tests/payment-regression.cjs`: 13/13 passed.
- `node tests/payment-status-regression.cjs`: 10/10 passed.
- `node tests/phonepe-checkout-regression.cjs`: 5/5 passed.
- `node tests/checkout-regression.cjs`: 10/10 passed.
- `node tests/checkout-discount-regression.cjs`: 14/14 passed.
- `node tests/product-workflow-regression.cjs`: 33/33 passed.
- Live PhonePe calls and sandbox transactions: not run; backend responses, timers, redirects, retry, and abort behavior were mocked.

### Blockers and follow-ups

- No F3 code blocker remains.
- The deployed backend must configure `PHONEPE_REDIRECT_URL_BASE` to the exact frontend `/payment/status` URL before end-to-end testing.
- Sandbox return-origin continuity, real provider timing, delayed reconciliation, and operational rollout remain deferred pending Phase F4 approval.
- Pre-existing frontend working-tree changes remain present and must continue to be preserved.

## Phase F3 verification addendum

Date: 2026-09-19  
Status: complete

### Files modified

- `docs/payments/FRONTEND_IMPLEMENTATION_LOG.md`: appended final F3 verification and repository-boundary results.

### Reasons

- Record checks completed after the main F3 entry without rewriting the append-only phase history.

### Verification

- Final `npx tsc --noEmit --pretty false`: passed.
- Final targeted ESLint: passed with no findings.
- Final `npm run build`: passed; `/payment/status` is present in the route manifest and 21/21 generated pages completed.
- Final targeted Prettier check: passed.
- Final `git diff --check`: passed.
- `git -C ../server status --short`: clean; no backend file was modified.
- Source inspection confirmed no popup, iframe, PhonePe SDK, `setInterval` loop, Order creation, global background poller, or direct PhonePe status call in F3.
- Pre-existing unrelated frontend working-tree changes remain present and were preserved.

### Tests

- Final payment tests: 13/13 passed.
- Final payment-status tests: 10/10 passed.
- Final PhonePe checkout tests: 5/5 passed.
- Final checkout regressions: 10/10 passed.
- Final checkout-discount regressions: 14/14 passed.
- Final product workflow regressions: 33/33 passed.

### Blockers and follow-ups

- No additional F3 blocker was found.
- Phase F4 remains gated on explicit approval; deployed redirect-base configuration and live sandbox validation remain prerequisites.

## Phase F4 — Recovery resilience and production readiness

Date: 2026-09-19  
Status: complete

### Files added

- `tests/payment-resilience-regression.cjs`: mocked browser-restart, token-isolation, visibility, offline/reconnect, timeout-budget, transient-failure, cleanup-policy, and retry-guard tests.

### Files modified

- `src/features/payment/payment-status.poller.ts`: added explicit pause/resume state while retaining one page-scoped controller, one timer, one request, and the original timeout deadline.
- `src/features/payment/components/PaymentStatusPage.tsx`: added visibility/offline listeners, stale/expired isolation cleanup, reconnect messaging, retry-window context, offline disabling, and a synchronous retry lock.
- `src/services/order/order-access-token.storage.ts`: added best-effort conditional token cleanup that removes only the token belonging to the abandoned recovery.
- `docs/payments/FRONTEND_PHONEPE_INTEGRATION_PLAN.md`: marked F4 complete and documented interruption recovery, visibility-aware polling, stale/expired cleanup, network behavior, and production safeguards.
- `docs/payments/FRONTEND_IMPLEMENTATION_LOG.md`: appended this Phase F4 record.

Payment initiation, `CheckoutModal`, the payment service, Redux architecture, Order creation, and all backend files were not modified in Phase F4.

### Recovery decisions

- Recovery remains automatic across refresh, tab close/reopen, and browser restart while the versioned local record is within `NEXT_PUBLIC_PHONEPE_RECOVERY_MAX_AGE_MS`.
- Recovery always restores the same `orderNumber` and guest token; no resilience path calls `POST /orders`.
- Stale recovery stops before polling, renders an explanation with the Order number, clears the recovery record/payment slice, and conditionally clears only its matching guest token.
- Backend `FAILED` preserves durable retry context. Backend `EXPIRED` clears durable abandoned context and its matching token while retaining in-memory same-page retry context.
- Backend `COMPLETED` retains the Phase F3 canonical cleanup behavior.

### Visibility decisions

- Hidden tabs cancel the scheduled timer and abort an active status request without changing payment state.
- Visible tabs resume only when online and schedule one normal-interval request rather than firing immediately.
- Hidden time consumes the original automatic-session timeout budget; pause/resume never resets the deadline.
- Duplicate pause/resume events cannot create duplicate timers or requests.

### Offline and transient-failure decisions

- Offline events pause the page-scoped poller, preserve recovery, display a reconnect message, and disable manual check/retry controls.
- Online events resume through the same delayed visibility path, avoiding reconnect bursts.
- Temporary backend/network timeouts remain non-terminal, retain recovery, and resume at the configured interval.
- Automatic timeout remains an unknown result and permits a manual backend check when online.

### Retry UX decisions

- Failed/expired screens show the existing Order identity and approximate remaining recovery window.
- Retry restores the same guest token, creates a fresh attempt timestamp for the same Order, and never creates an Order.
- A synchronous ref guard rejects rapid clicks before React state updates; the loading screen and offline-disabled control provide the visible guard.

### Verification

- `npm run typecheck`: passed.
- Targeted ESLint over all F4 source and resilience-test files: passed with no findings.
- Production build: passed; `/payment/status` remained in the route manifest and 21/21 generated pages completed.
- Final formatting, diff, source-safety, and backend-boundary checks are recorded in the Phase F4 verification addendum.

### Tests

- `node tests/payment-regression.cjs`: 13/13 passed.
- `node tests/payment-status-regression.cjs`: 10/10 passed.
- `node tests/payment-resilience-regression.cjs`: 10/10 passed.
- `node tests/phonepe-checkout-regression.cjs`: 5/5 passed.
- `node tests/checkout-regression.cjs`: 10/10 passed.
- `node tests/checkout-discount-regression.cjs`: 14/14 passed.
- `node tests/product-workflow-regression.cjs`: 33/33 passed.
- Live PhonePe calls and sandbox transactions: not run; browser/network/timer/provider behavior was mocked as required.

### Blockers and follow-ups

- No F4 code blocker remains.
- The deployed backend must configure `PHONEPE_REDIRECT_URL_BASE` to the exact frontend `/payment/status` URL before end-to-end testing.
- Real provider timing, cross-origin return continuity, deployment observability, and production rollout remain deferred pending Phase F5 approval.
- Pre-existing frontend working-tree changes remain present and must continue to be preserved.

## Phase F4 verification addendum

Date: 2026-09-19  
Status: complete

### Files modified

- `docs/payments/FRONTEND_IMPLEMENTATION_LOG.md`: appended final Phase F4 verification and repository-boundary results.

### Reasons

- Record the final checks run after the Phase F4 review adjustment without rewriting the append-only phase history.

### Verification

- Final `npm run typecheck`: passed.
- Final targeted ESLint over the F4 poller, status page, token storage, status tests, and resilience tests: passed with no findings.
- Final `npm run build`: passed; `/payment/status` remains in the route manifest and 21/21 generated pages completed.
- Final targeted Prettier check: passed.
- Final `git diff --check`: passed.
- `git -C ../server status --short`: clean; no backend file was modified.
- Source inspection confirmed no popup, iframe, PhonePe SDK, `setInterval` loop, Order creation, or global background poller in the Phase F4 recovery path.
- Pre-existing unrelated frontend working-tree changes remain present and were preserved.

### Tests

- Final payment-status tests: 10/10 passed.
- Final payment-resilience tests: 10/10 passed.
- The complete Phase F4 regression matrix remains: payment 13/13, PhonePe checkout 5/5, checkout 10/10, checkout discount 14/14, and product workflow 33/33.
- No live PhonePe transaction was performed.

### Blockers and follow-ups

- No additional Phase F4 code blocker was found.
- Deployment redirect-base configuration and live sandbox/observability validation remain Phase F5 rollout prerequisites.

## Phase F5 — Final frontend handover and go-live

Date: 2026-09-19  
Status: documentation implementation complete; final verification recorded in the addendum below

### Files added

- `docs/payments/FRONTEND_PAYMENT_MODULE.md`: authoritative frontend architecture, file inventory, API contracts, flow/recovery diagrams, state ownership, cleanup rules, configuration, scope, and implementation audit.
- `docs/payments/FRONTEND_GO_LIVE_GUIDE.md`: deployment alignment, backend redirect/webhook relationship, sandbox and production procedures, monitoring, rollback, and first real sandbox test.
- `docs/payments/FRONTEND_PHONEPE_CHECKLIST.md`: concise checkout, outcome, recovery, cleanup, security, regression, and sign-off checklist.

### Files modified

- `README.md`: replaced pre-integration payment guidance, documented the live payment architecture/environment/tests, removed PhonePe from future work, clarified full-page navigation, and linked the final document set.
- `docs/payments/FRONTEND_PHONEPE_INTEGRATION_PLAN.md`: marked F5 complete and reconciled the historical audit sections, configuration constraints, file inventory, rollout steps, and conclusion with live source.
- `docs/payments/FRONTEND_IMPLEMENTATION_LOG.md`: appended this F5 handover record without changing earlier phase history.

No runtime frontend source, UI behavior, backend file, dependency, or environment file was modified in Phase F5.

### Documentation decisions

- The implemented frontend is authoritative. Historical statements that PhonePe was absent, that only COD/partial COD were selectable, or that no durable incomplete-payment state existed were corrected.
- `/payment/status` is documented as the fixed live App Router return route. `NEXT_PUBLIC_PHONEPE_STATUS_ROUTE` validates intended configuration but does not dynamically create or rewrite a route.
- Full-page assignment is the only implemented redirect. `NEXT_PUBLIC_PHONEPE_REDIRECT_BEHAVIOR` validates that invariant rather than acting as a runtime strategy switch.
- The frontend webhook relationship is explicit: PhonePe calls backend `POST /payments/phonepe/webhook`; the browser never handles or authenticates callbacks.
- The absence of a runtime PhonePe feature flag is documented as a rollback constraint. A rollback artifact must stop new selection while preserving status recovery for in-flight Orders.
- Refunds are explicitly outside frontend scope and remain a Merchant Dashboard/backend operational task.

### Final implementation audit

- Passed: one Order creation boundary; initiation/status retry never creates another Order.
- Passed: no popup, iframe, SDK, direct provider-status request, global poller, or redirect-authoritative success path.
- Passed: the guest token is stored/restored and attached as `X-Order-Access-Token`; `tokenUrl` is memory-only.
- Passed: completion/failure/expiry/stale/transient cleanup policies match the live status page and tests.
- Non-blocking finding: `fetchPhonePePaymentStatus`, `clearPaymentRedirect`, `selectPaymentState`, and the exported `paymentService` object have tests/public exports but no current production component consumer. They do not form an alternate runtime flow; F5 reports them instead of changing code.
- Operational constraints: the route/redirect public settings are validation-only for currently static behavior, and there is no runtime PhonePe feature flag.
- No unrelated implementation inconsistency was silently changed.

### Manual deployment tasks

- Set the final production `NEXT_PUBLIC_API_URL` and exact backend `PHONEPE_REDIRECT_URL_BASE=<frontend-origin>/payment/status`.
- Validate that the correct PhonePe environment sends signed callbacks to the backend webhook URL.
- Confirm CDN/router direct-load and refresh handling for `/payment/status`.
- Prepare a recovery-preserving rollback artifact or procedure.
- Execute the sandbox checklist, then a controlled low-value production validation and sanitized monitoring review.

### Verification

- Documentation/source reconciliation and read-only payment safety searches completed before final command verification.
- TypeScript, production build, lint, payment/recovery/checkout/product tests, formatting, whitespace, and backend-boundary checks are recorded in the F5 verification addendum.

### Blockers and follow-ups

- No frontend implementation blocker was found.
- Real sandbox/provider timing, deployed redirect/webhook configuration, production routing, and operational monitoring require manual environment access and were not claimed as completed.

## Phase F5 verification addendum

Date: 2026-09-19  
Status: complete

### Files modified

- `docs/payments/FRONTEND_IMPLEMENTATION_LOG.md`: appended the final frontend verification, audit, and unrelated-issue classification.

### Payment verification

- `npm run typecheck`: passed.
- Targeted ESLint over the status route, complete payment feature, checkout handoff/modal, payment/Order/API services, environment/store/types, and dedicated payment tests: passed with no findings.
- `npm run build`: passed; compilation and build-time TypeScript completed, `/payment/status` is in the route manifest, and 21/21 pages generated.
- `node tests/payment-regression.cjs`: 13/13 passed.
- `node tests/phonepe-checkout-regression.cjs`: 5/5 passed.
- `node tests/payment-status-regression.cjs`: 10/10 passed.
- `node tests/payment-resilience-regression.cjs`: 10/10 passed.
- `node tests/checkout-regression.cjs`: 10/10 passed.
- `node tests/checkout-discount-regression.cjs`: 14/14 passed.
- `node tests/product-workflow-regression.cjs`: 33/33 passed.
- Targeted Prettier documentation check: passed.
- `git diff --check`: passed.
- Required five-document payment handover set: present.
- Read-only source audit found exactly one checkout `orderService.createOrder` call and no recovery-path Order creation, popup, iframe, SDK, direct PhonePe host/status request, or `setInterval` poller.
- `git -C ../server status --short`: clean; no backend file was modified.
- No live PhonePe or sandbox transaction was performed.

### Existing unrelated issues and non-regressions

- The repository had pre-existing unrelated frontend working-tree changes. They were preserved and are not classified as PhonePe regressions.
- The payment unit run emitted Redux Toolkit's development-only `SerializableStateInvariantMiddleware` timing warning once; all 13 tests passed and the middleware is disabled in production builds.
- The non-blocking unused public payment exports documented in the audit predate this documentation-only phase and do not create a second runtime flow.
- No TypeScript, build, targeted-lint, test, formatting, whitespace, or backend-boundary failure remains.

### Final manual gates

- Configure and validate deployed frontend/backend URLs, backend redirect base, backend webhook registration, production direct-route handling, monitoring redaction, and the recovery-preserving rollback artifact.
- Run the first real sandbox transaction described in `FRONTEND_GO_LIVE_GUIDE.md`, then complete and sign `FRONTEND_PHONEPE_CHECKLIST.md` before production enablement.

## Phase F5 README formatting correction

Date: 2026-09-19  
Status: complete

- A broad Markdown-formatting pass on the legacy README was removed before handover so unrelated historical formatting remained intact; only the scoped payment content and unavoidable local line-ending boundaries remain in its diff.
- The three new payment documents plus the existing plan/log pass the targeted Prettier check. The legacy README is intentionally excluded from that style gate.
- Final `git diff --check` passes after the correction.
- This documentation-only correction occurred after the successful build/tests and did not modify runtime source or invalidate those results.

## Phase F6 — Payment contract update (UPI and Partial COD)

Date: 2026-09-20  
Status: implementation complete; verification recorded in the F6 addendum below

### Files added

- `src/features/payment/payment-display.ts`: central customer labels, online-method predicate, canonical status labels, and read-only historical `phonepe` to UPI mapping.

### Files modified

- `src/types/payment.ts`: added the live canonical payment-status union and `paymentStatus` on initiate/status responses while retaining provider-attempt states.
- `src/types/order.ts`: changed new Order methods to `cod | partial_cod | upi`, added the backend payment amount split, and isolated historical `phonepe` compatibility to response rendering.
- `src/features/payment/index.ts`: exports the shared payment display helpers.
- `src/features/payment/store/payment-recovery.storage.ts`: persists canonical status, public method, and backend amount split; migrates historical `phonepe` recovery to UPI without inventing amounts.
- `src/features/payment/store/payment.slice.ts`: carries method, canonical status, and backend amounts through hydration/initiation/polling/recovery.
- `src/features/checkout/phonepe-checkout.ts`: keeps the technical PhonePe route orchestration while accepting UPI/Partial COD and copying the Order's backend amounts into recovery.
- `src/features/checkout/components/CheckoutModal.tsx`: exposes Cash on Delivery, Partial COD, and UPI; both online branches reuse the existing initiation/redirect path and customer copy says UPI.
- `src/features/checkout/components/CheckoutSuccess.tsx`: centralizes method/status labels and renders the Partial COD backend amount breakdown.
- `src/features/payment/payment-status.ts`: adds Partial COD and refunded canonical presentations while preserving attempt-state polling semantics.
- `src/features/payment/components/PaymentStatusPage.tsx`: uses UPI recovery copy, renders “30% Paid Successfully”, and displays saved backend `onlineAmount`/`codAmount` values.
- `src/app/policies/payment/page.jsx`: aligns customer policy copy with COD, Partial COD, and UPI.
- `tests/payment-regression.cjs`: updates response/Redux/recovery contracts and adds historical recovery migration coverage.
- `tests/phonepe-checkout-regression.cjs`: covers UPI visibility, absence of a PhonePe selector option, Partial COD helper text, amount persistence, and one-Order online handoff.
- `tests/payment-status-regression.cjs`: covers canonical Partial COD/refunded presentation, UPI recovery wording, and amount rendering.
- `tests/payment-resilience-regression.cjs`: updates durable recovery and status fixtures to the F6 contract.
- `tests/product-workflow-regression.cjs`: covers UPI/Partial COD Order summaries, backend amount breakdowns, and historical method compatibility.
- `README.md`: updates the payment overview, architecture, setup, and handover wording.
- `docs/payments/FRONTEND_PAYMENT_MODULE.md`: reconciles the authoritative module guide to the live F6 contract.
- `docs/payments/FRONTEND_GO_LIVE_GUIDE.md`: adds UPI/Partial COD deployment and sandbox/production validation.
- `docs/payments/FRONTEND_PHONEPE_CHECKLIST.md`: replaces the customer-method checklist with UPI/Partial COD/COD coverage.
- `docs/payments/FRONTEND_PHONEPE_INTEGRATION_PLAN.md`: marks F6 complete and records the current contract as superseding historical F0-F5 public-method wording.
- `docs/payments/FRONTEND_IMPLEMENTATION_LOG.md`: appends this F6 record without rewriting prior phase history.

### Contract and compatibility decisions

- New Order requests send only `cod`, `partial_cod`, or `upi`.
- PhonePe remains the gateway implementation, so `/payments/phonepe/initiate`, `/payments/phonepe/status/:orderNumber`, technical function names, environment keys, and the versioned recovery key are unchanged.
- Canonical JSON payment statuses are `pending`, `partially_paid`, `paid`, `failed`, and `refunded`. Uppercase provider-attempt states remain a separate polling contract.
- `partially_paid` is terminal success for Partial COD.
- The 30%/70% split is backend policy. The frontend persists and displays `order.payment.onlineAmount` and `order.payment.codAmount`; it performs no percentage calculation.
- Historical Order/recovery method `phonepe` is accepted only on read and rendered as UPI. Missing historical amount splits stay unavailable rather than being reconstructed.

### Orchestration, recovery, and UX decisions

- Payment orchestration, endpoint names, full-page redirect, page-scoped poller, and retry behavior were not redesigned.
- UPI and Partial COD share the established same-Order initiation and recovery path.
- Customer-facing checkout/recovery/success copy uses UPI, Partial COD, and Cash on Delivery; PhonePe remains only in technical gateway contexts.
- No separate Order details or Order history UI exists in the live frontend; the implemented summary surfaces are `CheckoutSuccess` and `/payment/status`.
- Retry still reuses the same Order and guest token. No recovery path creates an Order.
- Completed Partial COD clears recovery through the existing completed-attempt cleanup boundary after rendering the backend-authoritative result.

### Test policy and blockers

- Provider, browser redirect, timers, backend responses, and storage are mocked; no live PhonePe transaction is performed.
- Manual deployed sandbox validation remains required for live UPI and Partial COD reconciliation.

## Phase F6 verification addendum

Date: 2026-09-20  
Status: complete

### Automated verification

- `npm run typecheck`: passed.
- Targeted ESLint over F6 payment/order types, payment feature, checkout modal/handoff/success, payment policy, and affected tests: passed with no findings.
- `npm run build`: passed after permitting the existing `next/font` Google Fonts fetch; compilation and build-time TypeScript succeeded, `/payment/status` is present, and 21/21 pages generated.
- `node tests/payment-regression.cjs`: 14/14 passed.
- `node tests/phonepe-checkout-regression.cjs`: 6/6 passed.
- `node tests/payment-status-regression.cjs`: 10/10 passed.
- `node tests/payment-resilience-regression.cjs`: 10/10 passed.
- `node tests/checkout-regression.cjs`: 10/10 passed.
- `node tests/checkout-discount-regression.cjs`: 14/14 passed.
- `node tests/product-workflow-regression.cjs`: 34/34 passed.
- Targeted Prettier check over F6 source, tests, and payment documents: passed. The legacy README remains intentionally outside the broad formatting pass.
- `git diff --check`: passed.

### Source and boundary audit

- Exactly one production `orderService.createOrder` call remains, in `CheckoutModal`; no recovery/status path creates an Order.
- No `window.open`, iframe, PhonePe SDK, direct PhonePe-host status call, or global poller was introduced.
- Customer-facing React source contains no PhonePe label; remaining PhonePe identifiers are technical gateway functions/components/routes and historical compatibility.
- The centralized Axios client, guest-token header flow, response envelope, full-page redirect, and page-scoped poller remain intact.
- The sibling backend was inspected read-only and no backend file was modified by F6. Its working tree already contains the live backend contract changes and is therefore not clean; those files are outside this frontend phase.

### Blockers and manual gates

- No frontend TypeScript, build, lint, regression, formatting, or whitespace blocker remains.
- No live sandbox transaction was run. Deployed redirect URL, webhook/provider environment, production API origin, canonical `paid`/`partially_paid` responses, and real backend amount splits require manual sandbox sign-off.

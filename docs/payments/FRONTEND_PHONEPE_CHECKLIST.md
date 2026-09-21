# Frontend UPI and Partial COD QA checklist

Environment: `sandbox / production`  
Frontend URL: ____________________  
Backend URL: ____________________  
Build/commit: ____________________  
Browser/device: ____________________  
Tester/date: ____________________

Record only non-sensitive Order numbers, timestamps, methods, and canonical statuses. Do not capture guest tokens or checkout URLs.

## Preflight

- [ ] `NEXT_PUBLIC_API_URL` targets the intended backend.
- [ ] `/payment/status` loads directly and after refresh.
- [ ] Backend `PHONEPE_REDIRECT_URL_BASE` is the exact frontend status URL.
- [ ] PhonePe webhook targets backend `POST /payments/phonepe/webhook`, not the frontend.
- [ ] No provider secret or webhook credential is in frontend configuration.

## Checkout

- [ ] Cash on Delivery is visible and succeeds through the existing confirmation UI.
- [ ] Partial COD (30% online, 70% on delivery) is visible.
- [ ] Partial COD helper says: “Pay 30% now using UPI. The remaining 70% will be collected on delivery.”
- [ ] UPI is visible.
- [ ] PhonePe is absent as a customer payment option.
- [ ] RHF/Zod validation and customization uploads remain intact.
- [ ] UPI submission creates exactly one Order.
- [ ] Partial COD submission creates exactly one Order.
- [ ] Online checkout controls/modal close are disabled during initiation.
- [ ] “Redirecting to UPI...” appears.
- [ ] Browser uses full-page redirect; no popup or iframe opens.
- [ ] Initiation failure preserves cart, token, recovery, and existing Order.
- [ ] Retry creates no additional Order.

## Payment outcomes

- [ ] Canonical `pending` displays waiting/processing and continues bounded polling.
- [ ] Canonical `paid` displays UPI success only after backend confirmation.
- [ ] Canonical `partially_paid` displays “30% Paid Successfully”.
- [ ] Partial COD displays backend `onlineAmount` as `Paid Online`.
- [ ] Partial COD displays backend `codAmount` as `Pay on Delivery`.
- [ ] Amounts match the backend response; no frontend percentage calculation is used.
- [ ] Canonical `failed` shows failure and preserves retry context.
- [ ] Canonical `refunded` displays refunded state without a frontend refund action.
- [ ] Attempt `CREATED`/`PENDING` keeps polling.
- [ ] Attempt `FAILED` allows same-Order retry.
- [ ] Attempt `EXPIRED` shows expiry and allows same-page, same-Order retry.
- [ ] Poll timeout reports an unknown/delayed result rather than assuming success or failure.
- [ ] Rapid retry clicks result in one initiation request.

## Recovery

- [ ] Refresh restores the same Order/token and UPI or Partial COD wording.
- [ ] Tab reopen restores recovery in the same browser.
- [ ] Browser restart within the recovery window restores recovery.
- [ ] Hidden tab pauses polling.
- [ ] Visible resume waits one normal interval with no burst.
- [ ] Hidden time counts against the original timeout.
- [ ] Offline mode preserves recovery and disables active controls.
- [ ] Reconnect resumes once without duplicate requests.
- [ ] Temporary backend timeout/5xx remains nonterminal.
- [ ] Missing recovery shows guidance and makes no unauthorized request.
- [ ] Stale recovery explains expiry and clears only matching recovery/token data.
- [ ] Historical `phonepe` recovery renders as UPI.
- [ ] Historical recovery with no amount split never invents Partial COD amounts.

## Order summaries and cleanup

- [ ] Order confirmation uses Cash on Delivery, Partial COD, or UPI Payment labels.
- [ ] No customer summary says “PhonePe Payment”.
- [ ] Partial COD summary shows canonical status and backend online/COD amounts.
- [ ] `paid` completion clears recovery/Redux and performs existing checkout cleanup.
- [ ] `partially_paid` completion clears recovery/Redux and performs existing checkout cleanup.
- [ ] Failure preserves same-Order retry context and guest token.
- [ ] Expired/stale cleanup cannot delete a newer checkout token.
- [ ] `tokenUrl` is absent from local storage and persisted recovery.

## Security and API boundaries

- [ ] `POST /orders` sends only `cod`, `partial_cod`, or `upi`.
- [ ] Order creation carries one stable `Idempotency-Key` for its body.
- [ ] Initiate/status carry `X-Order-Access-Token` from the created Order.
- [ ] Initiate carries no manually generated `Idempotency-Key`.
- [ ] Components do not manually add `Authorization`.
- [ ] Guest token never appears in URL, logs, analytics, screenshots, or provider data.
- [ ] Browser makes no direct PhonePe status/provider call.
- [ ] Redirect parameters alone never produce payment success.
- [ ] Backend status is the only payment authority.
- [ ] Payment retry reuses the existing Order and never calls `POST /orders`.
- [ ] No PhonePe SDK, iframe, popup, or global background poller is present.

## Regression and sign-off

- [ ] Desktop checkout smoke test passed.
- [ ] Mobile checkout smoke test passed.
- [ ] Product/cart/customization regression passed.
- [ ] Discount checkout regression passed.
- [ ] Browser back/forward behavior did not create another Order.
- [ ] Sanitized monitoring shows no unexpected initiation/status errors.
- [ ] Backend confirms canonical method, payment status, amounts, and Order state.

Result: `PASS / FAIL / BLOCKED`  
Notes and non-sensitive Order numbers:

```text

```

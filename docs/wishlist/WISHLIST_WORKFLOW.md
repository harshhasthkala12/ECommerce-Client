# Wishlist audit and fix

## Discovered root cause

The original `ProductWishlistButton` called only
`dispatch(toggleWishlistProduct(productId))`. That reducer inserted/deleted an ID
in a volatile Redux array. **There was no wishlist HTTP request at all**, so
MongoDB could not receive a save. Redux started empty on every refresh.

`WishlistView` was independently a placeholder: it displayed "wishlist features
become available" for authenticated users, never fetched `/wishlist`, and never
rendered products. Filling a heart locally could not populate this page.

Additionally, both product entry points preferred the business `product.productId`
over `product._id`. This was a latent second blocker: wiring that identifier to
the backend would violate its MongoDB ID contract. It was not the reason for an
HTTP failure originally, because no request was made.

The Firebase listener and central Axios Bearer interceptor already existed. They
were not bypassed by a broken wishlist API implementation; no such implementation
existed. The token helper is now hardened against restored-auth timing, and
wishlist requests without a token are blocked before transport.

No client-generated customer ID was found. None has been introduced. The Firebase
token still lets the existing backend guard and `CurrentUser()` resolve the
customer. Backend files were inspected read-only and were not modified.

## Complete workflow

```text
Product Shelf / Product Detail / saved ProductCard on Wishlist Page
  -> existing shared ProductWishlistButton (Mongo product._id)
  -> wait for resolved auth; block while another full-list request is pending
  -> guest: remember pending add in tab sessionStorage -> existing /auth phone login
       -> validated same-origin returnTo -> auth-ready GET -> resume add once
  -> authenticated: shared Redux changeWishlist action
       [PREVIOUS FAILURE: local toggle only, no API call]
  -> wishlistService -> centralized Axios request interceptor
  -> Firebase authStateReady() -> currentUser.getIdToken()
       (Firebase refreshes expired/soon-to-expire tokens; no stored token used)
  -> Authorization: Bearer <Firebase ID Token>
  -> outline heart: POST /wishlist/<Mongo _id>
     filled heart:  DELETE /wishlist/<Mongo _id>
  -> backend authentication -> CurrentUser customer -> existing MongoDB repository
  -> successful response: { success, timestamp, data: { products } }
  -> replace shared Redux products and _id membership from response
  -> shelf/detail hearts + desktop header/mobile menu + Wishlist Page update

Initial load / refresh
  -> existing AuthProvider onIdTokenChanged resolves session
  -> WishlistSync (mounted once inside AuthProvider/StoreProvider)
  -> GET /wishlist with current Firebase token
  -> shared Redux products + productIds
  -> saved hearts and WishlistView ProductCards
       [PREVIOUS FAILURE: no hydration; page was always a placeholder]
```

An initial fetch failure renders an error/retry state, not a fake empty wishlist.
Failed mutations leave the previous products/hearts intact and display a useful
error. A `409` add means already liked: fetch the authoritative list rather than
toggle off or fabricate success. A failed reconciliation is still an error.
Wishlist `401` errors retain their HTTP status through Redux serialization and
use the existing logout flow before returning to login. Duplicate clicks are
serialized because each backend operation returns the complete wishlist.
Request IDs prevent late responses from restoring another account's wishlist
after logout/account switching; repeated token events for the same UID do not
clear saved products.

Pending-login storage contains only a product ID, never a token or customer ID.
If browser storage is unavailable, login still returns to the product page and
the user can retry the heart. The pending intent is consumed once before the
resumed add; a failed add surfaces an error and can be retried normally.

## Code changes: before, after, reason

Paths below are relative to the client workspace. No existing backend contract,
phone/OTP authentication, Redux provider, or Axios instance was replaced.

| File                                                       | Before                                                                                              | After                                                                                                                                                       | Reason                                                                                                                                                             |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/components/home/ProductShelf/ProductCard.tsx`         | `productId={product.productId                                                                       |                                                                                                                                                             | product._id}`                                                                                                                                                      | `productId={product._id}` | Send Mongo identity, not business ID. |
| `src/components/product/ProductInfo/ProductInfo.tsx`       | Wishlist receives `productId` (business-ID-first local variable).                                   | Wishlist receives `product._id`; unrelated cart logic unchanged.                                                                                            | Same backend identity on detail and shelf.                                                                                                                         |
| `src/features/wishlist/ProductWishlistButton.tsx`          | Guest toast only; authenticated `dispatch(toggleWishlistProduct(productId))`.                       | Guest login redirect/pending intent; shared async add/remove; pending disable; failure handling.                                                            | Actually reach backend and fill only on successful authoritative response.                                                                                         |
| `src/features/wishlist/store/wishlist-slice.ts`            | Volatile local `productIds` toggle, no requests.                                                    | Retained slice with shared `loadWishlist`/`changeWishlist` thunks, products, loading/error state, serialized HTTP status, request IDs and account clearing. | One synchronized source of state; fetch after refresh; guard races and false success.                                                                              |
| `src/features/wishlist/store/wishlist-hooks.ts`            | Selectors only.                                                                                     | Existing selectors retained; shared `useWishlistError` handles useful errors and 401 logout/login.                                                          | Consistent handling across page, hearts, and initial/resumed loads.                                                                                                |
| `src/features/wishlist/WishlistView.tsx`                   | Permanent placeholder; no products or fetch state.                                                  | Shared products rendered through existing ProductCard; auth/loading/empty/error/retry states; login returns to wishlist.                                    | Display persisted backend products and reuse removal control.                                                                                                      |
| `src/features/wishlist/WishlistSync.tsx` (new)             | No auth-ready wishlist initialization.                                                              | GET when authenticated UID resolves; resume one pending add after GET; ignore outdated account errors.                                                      | Fill hearts everywhere even when wishlist page has not been visited.                                                                                               |
| `src/features/wishlist/wishlist-login.ts` (new)            | No return destination or pending save.                                                              | Tab-local pending product, one-time consumption, validated same-origin `returnTo`.                                                                          | Resume the user's intent without changing Firebase auth or trusting external redirects.                                                                            |
| `src/services/wishlist/wishlist.service.ts` (new)          | No wishlist service.                                                                                | GET/POST/DELETE through existing Axios; Mongo ID guard; real envelope parsing; 409 GET reconciliation.                                                      | Connect existing UI to unchanged backend APIs.                                                                                                                     |
| `src/services/api/endpoints.ts`                            | No wishlist endpoint entries.                                                                       | `WISHLIST: '/wishlist'` and encoded `WISHLIST_PRODUCT(id)`.                                                                                                 | Preserve endpoint registry architecture.                                                                                                                           |
| `src/services/api/api.ts`                                  | Existing interceptor attaches token when available; could transport a wishlist request without one. | Same interceptor/instance; tokenless wishlist requests reject as 401 before transport.                                                                      | Never send unauthenticated wishlist mutations. Other public requests unchanged.                                                                                    |
| `src/lib/firebase/auth.ts`                                 | Immediate `currentUser` read; `return user ? user.getIdToken() : null`.                             | Await `auth.authStateReady()`; read current user; `await user.getIdToken()`.                                                                                | Avoid restored-session race and catch asynchronous token failures; let Firebase refresh valid tokens.                                                              |
| `src/providers/app-providers.tsx`                          | AuthProvider contains existing application providers/UI.                                            | One WishlistSync inside existing AuthProvider/Redux boundary.                                                                                               | Initialize shared wishlist without duplicating per-button fetch effects.                                                                                           |
| `src/features/auth/AuthForm.tsx`                           | Both authenticated redirects hardcoded `/profile`.                                                  | Both use `authReturnTo()`; default remains `/profile`.                                                                                                      | Return from unchanged phone login to initiating product/wishlist page.                                                                                             |
| `src/components/layouts/WishlistButton/WishlistButton.tsx` | Static outline header heart.                                                                        | Reads shared IDs; filled when nonempty; accessible saved-count label.                                                                                       | Header reflects saves/removals/logout.                                                                                                                             |
| `src/components/layouts/MobileMenu/MobileMenu.tsx`         | Static wishlist navigation heart.                                                                   | Same shared IDs determine fill and accessible saved-count label.                                                                                            | Synchronize existing mobile entry point too.                                                                                                                       |
| `tests/wishlist-regression.cjs` (new)                      | No server-backed wishlist regression suite.                                                         | 12 real-module tests with isolated central Axios adapter and mocked auth/browser boundaries.                                                                | Assert handler execution, URLs, methods, IDs, Bearer presence, state, errors, account races, login resumption and refresh restoration without logging credentials. |
| `docs/wishlist/WISHLIST_WORKFLOW.md` (new)                 | No audit deliverable.                                                                               | Root cause, flow, file inventory, change comparison and verification limits.                                                                                | Record evidence and remaining live checks.                                                                                                                         |

## Files inspected

Directly read or examined through the new real-module tests:

- `package.json`
- `tsconfig.json`
- `src/config/env.ts`
- `src/config/navigation.ts`
- `src/components/home/ProductShelf/ProductCard.tsx`
- `src/components/product/ProductInfo/ProductInfo.tsx`
- `src/components/layouts/WishlistButton/WishlistButton.tsx`
- `src/components/layouts/MobileMenu/MobileMenu.tsx`
- `src/components/layouts/Header/DesktopHeader.tsx`
- `src/components/layouts/Header/MobileHeader.tsx`
- `src/components/layouts/Header/Header.tsx`
- `src/features/wishlist/ProductWishlistButton.tsx`
- `src/features/wishlist/WishlistView.tsx`
- `src/features/wishlist/store/wishlist-slice.ts`
- `src/features/wishlist/store/wishlist-hooks.ts`
- `src/features/wishlist/index.ts`
- `src/features/auth/AuthProvider.tsx`
- `src/features/auth/AuthForm.tsx`
- `src/features/auth/store/auth-slice.ts`
- `src/features/auth/store/auth-hooks.ts`
- `src/lib/firebase/auth.ts`
- `src/lib/firebase/persistence.ts`
- `src/lib/product.ts`
- `src/types/product.ts`
- `src/services/api/api.ts`
- `src/services/api/http-client.ts`
- `src/services/api/endpoints.ts`
- `src/services/api/errors.ts`
- `src/services/api/types.ts`
- `src/services/api/index.ts`
- `src/services/product/product.service.ts`
- `src/services/customer/customer.service.ts`
- `src/store/store.ts`
- `src/store/provider.tsx`
- `src/hooks/redux.ts`
- `src/hooks/index.ts`
- `src/providers/app-providers.tsx`
- `src/app/auth/page.tsx`
- `src/app/wishlist/page.tsx`
- `tests/category-regression.cjs`
- `tests/product-experience-browser.mjs`
- `.next/dev/types/routes.d.ts` (generated file; existing malformed tail blocks standard typecheck)

Project-wide searches covered `wishlist`, `Wishlist`, `Heart`, `getIdToken`,
`onAuthStateChanged`, `onIdTokenChanged`, and wishlist-related tests. Other matches
were decorative hearts, not save/remove controls, in
`src/app/policies/terms/page.jsx`, `src/app/policies/privacy/page.jsx`,
`src/app/contact/page.jsx`, `src/app/careers/page.tsx`, and `src/app/about/page.jsx`.
The barrel matches in `src/features/index.ts` and
`src/features/wishlist/store/index.ts` only export existing functionality.
No other client wishlist mutation implementation was found.

Backend read-only contract confirmation:

- `../server/src/modules/wishlist/controllers/wishlist.controller.ts`
- `../server/src/modules/wishlist/services/wishlist.service.ts`
- `../server/src/modules/wishlist/dto/wishlist-response.dto.ts`
- `../server/src/modules/wishlist/repositories/wishlist.repository.ts`
- `../server/src/common/interceptors/response.interceptor.ts`

New files in the change table were also inspected/verified. Existing unrelated
cart, checkout, order, and test working-tree changes were preserved.

## Verification checklist

"Pass (isolated)" means the real client code was executed with mocked Firebase/
browser boundaries and an isolated Axios adapter, not a production Firebase
login or MongoDB transaction.

| Required check                               | Result                                                                                                                                                                               |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Product Shelf heart works                    | Pass (isolated): entry point passes `_id`; actual shared handler posts and changes saved membership.                                                                                 |
| Product Detail heart works                   | Pass (isolated): entry point passes `_id` to the same tested handler.                                                                                                                |
| Unauthenticated users cannot add             | Pass (isolated): idle/guest thunks and guest handler send no HTTP requests; missing-token interceptor blocks transport.                                                              |
| Login flow resumes correctly                 | Pass (isolated): safe return URL, auth-ready GET, one resumed POST; pending add consumed once. Live phone/OTP smoke test pending.                                                    |
| Firebase ID Token attached                   | Pass (isolated): actual central interceptor uses changing current tokens; token helper waits for readiness and calls getIdToken per request. Live Firebase token acceptance pending. |
| Correct Mongo `_id` sent                     | Pass (isolated): exact POST/DELETE URL asserted; both entry points tested with different business ID. Invalid IDs rejected before transport.                                         |
| Backend saves product in MongoDB             | **Not live verified**: client POST contract is asserted and existing backend write path confirmed read-only. Requires an authenticated test customer and live database check.        |
| Filled heart persists after refresh          | Pass (isolated): a new Redux store restores saved IDs from GET; actual handler renders filled heart from shared IDs. Live browser refresh pending.                                   |
| Wishlist page loads saved products           | Pass (isolated): auth-ready sync fetch and real WishlistView product/loading/guest/empty/error rendering tested.                                                                     |
| Remove works                                 | Pass (isolated): actual handler sends DELETE; successful list response clears products/membership; failed DELETE preserves saved item.                                               |
| 409 Conflict handled                         | Pass (isolated): add reconciles via GET and remains liked; failed reconciliation surfaces error, no fake success.                                                                    |
| No duplicate wishlist implementations remain | Pass: shelf/detail/wishlist ProductCards share one button, mutation thunk and service; removed local toggle reducer.                                                                 |
| Existing authentication architecture intact  | Pass by inspection: same AuthProvider, onIdTokenChanged, Firebase Phone Authentication, OTP verification, Redux store and Axios instance.                                            |
| Header/mobile navigation synchronized        | Pass (isolated): both use shared membership and update fill/count labels.                                                                                                            |
| No stale-account state or duplicate writes   | Pass (isolated): pending requests serialized; logout/account switch invalidates late responses.                                                                                      |
| Malformed responses do not fake success      | Pass (isolated): invalid response leaves membership unchanged and surfaces error.                                                                                                    |

Commands/results:

```text
node --test tests/wishlist-regression.cjs
  12 tests passed, 0 failed.

node --test tests/wishlist-regression.cjs tests/category-regression.cjs \
  tests/product-workflow-regression.cjs tests/order-sku-workflow.cjs \
  tests/checkout-regression.cjs tests/checkout-discount-regression.cjs
  Final combined run: 93 tests passed, 0 failed (includes all 12 wishlist tests).

npm run typecheck
  Blocked by pre-existing syntax corruption in .next/dev/types/routes.d.ts.
  next typegen succeeded, but generates .next/types and did not repair dev output.
  Read-only TypeScript compiler check excluding .next/dev/types: 0 diagnostics.

npx eslint <changed wishlist/auth/API/product/header/provider files and test>
  Passed, no diagnostics.
```

No debug token dumps or temporary wishlist logging were added. The existing
development-only central Axios URL logger was preserved; assertions inspect
token presence and responses in isolated tests without exposing real secrets.
The older `tests/product-experience-browser.mjs` assumes the removed local-toggle/
guest-toast behavior and is not evidence for the new authenticated API flow; it
was not modified or reported as passing.

### Live smoke test still required

Use an existing test customer and active product whose business ID differs from
its Mongo `_id`. As a guest, click the shelf heart, complete existing phone login,
and confirm return/resumed save. In browser Network, verify POST `/wishlist/<_id>`,
Bearer header presence (do not copy/log its value), successful response and saved
products. Verify the customer's existing wishlist record in MongoDB. Open the
detail page, refresh, navigate to `/wishlist`, then remove the product and verify
DELETE plus the refreshed empty/saved states across shelf/detail/header. Repeat
with an already-liked item and confirm 409 reconciles without unliking it.

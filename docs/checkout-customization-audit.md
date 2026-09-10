# Checkout customization audit and verification

## Audit before implementation

- Product detail already uses `ProductHero`, `ProductInfo`, and permission-gated `CustomizationInputs`.
- Product drafts already persist in LocalStorage. The old image picker stored one data URL as `uploadedImage`; text was `message`.
- Cart uses Redux, `hhk-cart` version 1, and the existing StoreProvider persistence subscription. Old customization used `message` / `image`. The product/variant key merged personalized copies and overwrote earlier customization.
- Checkout is the existing dynamically imported `CheckoutModal`, not a standalone checkout route. Its existing success flow is an order-confirmation view with Continue shopping.
- **Confirmed submission blocker:** the Zod schema required `billing` even while `billingSame` was true and billing inputs were hidden. React Hook Form therefore never invoked the valid submit callback. Hidden errors were not rendered. The submit button and `onSubmit` wiring were already correct.
- No Firebase Storage upload helper or checkout upload pipeline existed. The Firebase app and authentication helpers already existed.
- `orderService.createOrder` already calls the centralized client's POST `/orders` and sends `Idempotency-Key` and the saved `X-Order-Access-Token`. The API interceptor already attaches a Firebase ID token for signed-in users. The base URL already comes from `NEXT_PUBLIC_API_URL`; no API route or new backend contract is needed.
- Installed Next.js is **16.2.12**, despite the task's Next.js 15 description. Bundled docs were read before editing.

## Incremental decisions

- Keep the existing components, Redux slice, LocalStorage key/version, API client, guest-token storage, and confirmation view.
- Normalize legacy product/cart data to optional `text`, `images`, and `spotifyLink`. Filter disabled fields again when creating the cart snapshot.
- Store image data URLs in Redux/LocalStorage because Files serialize to empty objects and object URLs expire across refresh. Preview components create and revoke their own object URLs from that data. Pending selected Files also get previews while being read.
- Show storage failures and reject Add to bag if the proposed cart cannot be persisted. Large images may exceed browser LocalStorage capacity; they are not silently accepted and lost on refresh.
- Give customized cart lines stable IDs; preserve the original product/variant key for ordinary items. Quantity selectors and rendered keys account for separate customized copies.
- Validate billing only when it differs from shipping, display form failures, and reuse the existing synchronous submission lock plus a disabled/loading UI.
- Load the Storage SDK through the new missing helper using the existing Firebase app. Upload local images in parallel within each item to `order_customizations/{temporary UUID}/{cart line}/{index}.{type}`. Keep the operation bounded and save each returned URL immediately through Redux and the existing persistence subscription.
- Await successful sibling uploads even when another fails. Retry only the remaining local images. Already uploaded Firebase URLs pass through unchanged.
- Build the order payload only after uploads complete. Omit empty customization and preserve variant SKU fallback when no variant ID is available. Keep the same idempotency key for an unchanged payload on retry.
- Save the response's guest token, clear the cart and checkout draft, reset the form, and show the existing confirmation. Clearing product drafts also notifies a mounted product page so its previews are revoked.

## Checks

Run `node --test tests/checkout-regression.cjs`. This uses the installed TypeScript compiler and Node test runner without additional dependencies. Coverage includes legacy persistence, customized line separation, quantity updates, partial upload failure and retry, guest-token headers, all eight customization-permission combinations, and authenticated Authorization headers.

Run `node tests/checkout-browser.mjs` with the frontend running and a **disposable** Chrome instance using remote debugging port 9224. Override `CHECKOUT_TEST_ORIGIN` and `CHROME_DEBUG_ORIGIN` if needed. The test owns a new tab, seeds only that disposable browser's storage, and intercepts all order writes and Firebase Storage requests. It verifies:

- Local images, text and Spotify data survive refresh; previews use object URLs and no upload happens from the cart.
- Invalid checkout data and invalid separate billing show errors before uploading.
- Valid shipping with billingSame reaches the order request.
- Storage failure preserves the cart and blocks POST; order failure preserves uploaded URLs.
- The actual client POST includes UUID v4 idempotency and guest-token headers plus the new customization contract.
- Rapid submissions produce one request; retry reuses the key and uploaded URLs.
- Success saves the token, empties persisted cart state, displays confirmation and revokes previews.

TypeScript, production build and targeted ESLint passed. Repository-wide ESLint reports six pre-existing unescaped-entity errors and an unused import in the unrelated untracked `src/app/careers/page.tsx`; that file was not edited.

Live Firebase permissions and real order creation are not exercised by these intercepted tests. The configured bucket must permit the intended guest uploads under its existing Storage rules. No authentication mode or bucket rules were changed. See [Firebase's upload documentation](https://firebase.google.com/docs/storage/web/upload-files) for the Storage SDK and permission requirements.

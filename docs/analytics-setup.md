# Analytics setup

## Architecture

The storefront has one vendor loader:

```text
Next.js App Router -> window.dataLayer -> Google Tag Manager
                                         |-> GA4
                                         |-> Google Ads
                                         `-> Meta Pixel
```

`src/app/layout.tsx` loads one GTM container with Next.js's
`GoogleTagManager` component. Application code never loads `gtag.js`, Google
Ads, or `fbevents.js` directly. Client-side route and commerce events are
queued through `src/lib/gtm.ts`, including events emitted before GTM finishes
loading.

The application owns event timing and data. GTM owns vendor tags and routing.
This separation prevents duplicate vendor initialization and keeps checkout
business logic independent of analytics availability.

## Environment

Configure these public identifiers in every deployed environment:

```env
NEXT_PUBLIC_GTM_ID=GTM-T2L93XTX
NEXT_PUBLIC_GA4_ID=G-XXXXXXXXXX
NEXT_PUBLIC_GOOGLE_ADS_ID=AW-11530431180
NEXT_PUBLIC_META_PIXEL_ID=206264725775944
```

Replace `G-XXXXXXXXXX` with the production GA4 web-stream measurement ID.
`NEXT_PUBLIC_GTM_ID` loads the container. `NEXT_PUBLIC_META_PIXEL_ID` is read
by client code to build Meta-only `meta_pixel_event` data-layer messages. It
must be the public numeric ID of the existing Pixel; leave it unset to disable
these messages. The GA4 and Google Ads IDs are documented for GTM and are not
read by the storefront. If the GTM ID is absent, the application continues to
work but no vendor tags load.

## Data Layer contract

Every event is a plain `dataLayer.push`. Ecommerce events first push
`{ ecommerce: null }` so a previous ecommerce object cannot leak fields into
the next event.

Implemented events:

| Event              | When it is emitted                                                                 | Main fields                                                |
| ------------------ | ---------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| `page_view`        | Initial hydration and every unique App Router path/query navigation                | `page_path`, `page_location`, `page_title`                 |
| `view_item`        | A product detail view mounts                                                       | `ecommerce.currency`, `value`, `items`                     |
| `view_item_list`   | A product/category/occasion/search/home/related collection renders                 | `item_list_id`, `item_list_name`, `items`                  |
| `search`           | A non-empty `/search?q=...` result view renders                                    | `search_term`                                              |
| `add_to_wishlist`  | The wishlist API successfully adds the item, including the post-login continuation | `currency`, `value`, `items`                               |
| `add_to_cart`      | An item is added or its cart quantity is incremented                               | `currency`, `value`, `items`                               |
| `remove_from_cart` | A line is removed, decremented, or the cart is cleared                             | `currency`, `value`, `items`                               |
| `begin_checkout`   | The checkout modal opens with at least one item                                    | `currency`, `value`, complete `items`                      |
| `purchase`         | COD after order creation, or PhonePe after backend completion                       | `transaction_id`, `event_id`, `value`, `currency`, `shipping`, `items` |

`item_id` uses the selected SKU where one exists. `item_variant` also contains
that SKU. Purchase items come from the backend order response rather than from
untrusted cart totals. The current Order API does not return a tax field, so
`tax` is omitted. `shipping` is populated from `pricing.shippingFee`.

Purchase IDs are retained in a small, bounded local list (last 50 order
numbers) and an in-memory set after a successful data-layer enqueue. A pending
PhonePe snapshot is cleared after enqueue; a failed enqueue leaves it available
for retry. This is local duplicate protection, not proof of Meta delivery or
exactly-once counting. GA4 should also deduplicate on `transaction_id`.

## Required GTM configuration

Use container `GTM-T2L93XTX`. Do not add another GTM snippet to a theme,
hosting template, or custom script field.

### Variables

Create these Data Layer Variables (Data Layer Version 2):

| GTM variable name                | Data Layer Variable Name   |
| -------------------------------- | -------------------------- |
| `DLV - ecommerce`                | `ecommerce`                |
| `DLV - ecommerce.currency`       | `ecommerce.currency`       |
| `DLV - ecommerce.value`          | `ecommerce.value`          |
| `DLV - ecommerce.items`          | `ecommerce.items`          |
| `DLV - ecommerce.transaction_id` | `ecommerce.transaction_id` |
| `DLV - ecommerce.shipping`       | `ecommerce.shipping`       |
| `DLV - ecommerce.tax`            | `ecommerce.tax`            |
| `DLV - page_path`                | `page_path`                |
| `DLV - page_location`            | `page_location`            |
| `DLV - page_title`               | `page_title`               |
| `DLV - search_term`              | `search_term`              |

Also create Constant variables for the deployed GA4 measurement ID and Google
Ads conversion ID `AW-11530431180`. The Meta Pixel ID comes from the public
environment variable in each `meta_pixel_event`, not a second GTM constant.

### Triggers

The Google Tag configuration uses **Initialization - All Pages**. Application
events use Custom Event triggers:

| Event                     | Trigger                          |
| ------------------------- | -------------------------------- |
| Google Tag initialization | Initialization - All Pages       |
| `page_view`               | Custom Event: `page_view`        |
| `view_item`               | Custom Event: `view_item`        |
| `view_item_list`          | Custom Event: `view_item_list`   |
| `search`                  | Custom Event: `search`           |
| `add_to_wishlist`         | Custom Event: `add_to_wishlist`  |
| `add_to_cart`             | Custom Event: `add_to_cart`      |
| `remove_from_cart`        | Custom Event: `remove_from_cart` |
| `begin_checkout`          | Custom Event: `begin_checkout`   |
| `purchase`                | Custom Event: `purchase`         |

Although a traditional page-view tag often uses All Pages, this SPA sends an
explicit `page_view`. Trigger the GA4/Meta page-view event from that custom
event, not from a second All Pages page-view tag. This is required to avoid an
initial duplicate while still measuring client-side navigation.

### Tags

#### Google Tag (GA4)

1. Create one Google Tag using the production GA4 measurement ID.
2. Fire it on **Initialization - All Pages**.
3. Disable the tag's automatic/default page-view send (`send_page_view` must
   be `false`). The application emits the initial and SPA page views.
4. Create a GA4 Event tag whose event name is the built-in `{{Event}}` value.
5. Enable ecommerce data from the Data Layer and fire it on the nine custom
   event triggers above. Pass the page/search variables as event parameters
   where applicable.

Do not add a separate GA4 `gtag.js` tag to the application or container.

#### Google Ads conversion

1. Add a Conversion Linker tag on **All Pages**.
2. Create a Google Ads Conversion Tracking tag for the purchase conversion.
3. Use conversion ID `AW-11530431180` and the conversion label supplied by
   the corresponding Google Ads conversion action.
4. Set Value to `{{DLV - ecommerce.value}}`, Currency Code to
   `{{DLV - ecommerce.currency}}`, and Transaction ID to
   `{{DLV - ecommerce.transaction_id}}`.
5. Fire only on the `purchase` custom-event trigger.

No Google Ads script should be installed separately; GTM loads it when the
tag fires.

#### Meta Pixel

First inspect the **published** GTM container, host templates, and any other
injection tool for Meta Pixel tags. Reuse the existing Pixel setup. Do not add
a second base tag or keep existing Meta tags on the original `page_view`,
`view_item`, `search`, `add_to_cart`, `begin_checkout`, or `purchase` triggers
when switching them to the Meta-only trigger below. A GTM container export or
Preview is needed to establish what is currently published; the repository
cannot prove that a Meta tag is live.

Create Data Layer Version 2 variables `meta_pixel_id`, `meta_event_name`,
`meta_event_params`, `meta_event_id`, and `meta_page_url`. Set the existing
Meta event tag to fire on **Custom Event: `meta_pixel_event`** and map the first
four variables to Pixel ID, standard event name, parameters, and optional event ID. Initialize
the same Pixel once before that tag fires, using GTM tag sequencing if needed.
The first `meta_pixel_event` is the initial `PageView`, so a base tag must not
also send PageView. The event tag must fire once per data-layer event, including
subsequent App Router navigation, and must not enable automatic page-view
tracking. Keep Google tags on their current triggers.

The storefront produces only these Meta parameters: `content_type`,
`content_ids`, `contents` (product IDs and quantities), `value`, and `currency`.
It intentionally excludes search text, customer details, and checkout form
fields. `Purchase` additionally carries the deterministic `meta_event_id`
(`purchase_<order number>`) from the existing guarded lifecycle. Use this ID
as the Meta event ID, not the order number. `meta_page_url` contains only the
site origin and a trailing slash; it never contains a path, query, fragment,
or referrer. No Conversions API tag is included.

| Meta event | Storefront source | Status |
| --- | --- | --- |
| PageView | `page_view` on initial load and App Router navigation | Emitted |
| ViewContent | `view_item` on product detail | Emitted |
| Search | `search` on results view | Bridge emitted without the search term; safe browser URL handling still requires GTM verification |
| AddToCart | `add_to_cart` after cart update | Emitted |
| InitiateCheckout | `begin_checkout` when checkout opens | Emitted |
| AddPaymentInfo | `add_payment_info` | Mapping ready; no isolated payment-info completion hook exists |
| Lead | `generate_lead` | Mapping ready; no completed lead form exists |
| CompleteRegistration | `sign_up` | Mapping ready; phone OTP is sign-in, not confirmed account creation |
| Purchase | `purchase` from the guarded COD or confirmed PhonePe flow | Emitted |

Do not fire the three unsupported events from a click, page view, payment
selection, or sign-in merely to populate Events Manager. Add them only when a
corresponding confirmed action exists. The client now bridges events on payment
and query URLs, including confirmed PhonePe Purchase. It allowlists Meta event
parameters and supplies the origin-only `meta_page_url`; it never copies
`page_location`, `search_term`, the query, fragment, or referrer into the Meta
message. Standard browser Pixel tags can still collect `document.location`
and `document.referrer` independently, so **this client change alone does not
establish URL privacy or Meta delivery**. Do not treat `meta_page_url` as an
automatic override of the Pixel's page URL. Inspect the published GTM tag and
actual `facebook.com/tr` request `dl` and referrer fields before publishing.
The existing tag must use a verified transport that honors a safe URL or have
another verified URL-redaction mechanism; if it always sends the live document
URL, it cannot safely fire on sensitive query/payment URLs. Keep attribution
cookies only where the chosen transport handles them safely. Disable Pixel
automatic SPA history tracking, automatic advanced matching, and automatic
event detection, which bypass this explicit data-layer contract. The published
GTM workspace and Meta request behavior remain externally unverified.

## Validation after deployment

1. Open GTM Preview and confirm only one `gtm.js?id=GTM-T2L93XTX` request.
2. Navigate between routes and query strings; confirm one `page_view` per URL.
3. Check one product, list, search, wishlist, cart, and checkout action against
   the payload contract above.
4. Create a test order and confirm one `purchase` with the backend order number
   as `transaction_id`. Retrying the same idempotent submission must not add a
   second event.
5. In GA4 DebugView, verify item arrays and INR values.
6. In Google Ads Tag Diagnostics, verify the conversion ID, label, value,
   currency, and transaction ID.
7. In Meta Events Manager, select the same dataset/Pixel ID as
   `NEXT_PUBLIC_META_PIXEL_ID`, open **Test Events**, enter the storefront URL,
   and open the test browser session. With GTM Preview open, confirm exactly
   one Meta initialization and one PageView on first load. Navigate with an
   internal link and confirm one more PageView. View a product, add it
   to cart, and open checkout; check the expected standard names and INR,
   product IDs, quantity, and value. Inspect each Pixel request in browser
   Network tools for names, contact fields, tokens, and unsafe URLs.
8. For COD, create one successful test order and confirm exactly one Purchase
   with `eventID=purchase_<order number>`. Retry or reload and confirm no
   second Purchase. For UPI and Partial COD, confirm no Purchase on pending,
   failed, expired, or refunded status, and one Purchase only after confirmed
   PhonePe completion. Check the same ID in GTM Preview and Test Events.
9. In **Overview** and **Diagnostics**, check that the Pixel receives events
   without duplicate PageView/Purchase warnings. Test Events is for immediate
   validation; allow normal processing time for Overview. Do not publish the
   GTM changes until the duplicate and URL checks pass.
10. Confirm the browser console has no CSP violations. The application policy
   explicitly permits GTM, Google Analytics/Ads, Meta, and the existing
   Firebase reCAPTCHA/auth connections without using a wildcard script source.

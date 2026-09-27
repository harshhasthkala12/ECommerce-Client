# Analytics setup

## Architecture

The storefront has one analytics entry point:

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
NEXT_PUBLIC_META_PIXEL_ID=577290228444948
```

Replace `G-XXXXXXXXXX` with the production GA4 web-stream measurement ID.
Only `NEXT_PUBLIC_GTM_ID` is consumed by the storefront because GTM is the
single loader. The remaining values document the identifiers that must be
used in the GTM workspace; they are public IDs, not secrets. If the GTM ID is
absent, the application continues to work and simply does not load GTM.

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
| `purchase`         | The Order API returns a successful order creation response                         | `transaction_id`, `value`, `currency`, `shipping`, `items` |

`item_id` uses the selected SKU where one exists. `item_variant` also contains
that SKU. Purchase items come from the backend order response rather than from
untrusted cart totals. The current Order API does not return a tax field, so
`tax` is omitted. `shipping` is populated from `pricing.shippingFee`.

Purchase IDs are retained in a small, bounded local list (last 50 order
numbers) and an in-memory set. An idempotent order retry therefore cannot send
the same browser-side conversion twice. GA4 should also deduplicate on
`transaction_id`.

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

Also create Constant variables for the deployed GA4 measurement ID, Google
Ads conversion ID `AW-11530431180`, and Meta Pixel ID `577290228444948`.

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

Use the official Meta Pixel GTM template when available, or one base Custom
HTML tag. Initialize pixel `577290228444948` exactly once on
**Initialization - All Pages**. The base tag should initialize `fbq` but must
not send an automatic PageView. Add a Meta PageView tag triggered by the
custom `page_view` event so App Router navigations are measured without an
initial duplicate.

Do not keep another Meta Pixel integration in a host template, CMS field, or
application component.

#### Meta Purchase

Create a Meta Purchase tag on the `purchase` custom-event trigger and map:

- `value` -> `{{DLV - ecommerce.value}}`
- `currency` -> `{{DLV - ecommerce.currency}}`
- event ID -> `{{DLV - ecommerce.transaction_id}}`

When using Custom HTML after the base pixel has initialized, the equivalent
call is:

```html
<script>
  fbq(
    "track",
    "Purchase",
    {
      value: {{DLV - ecommerce.value}},
      currency: "{{DLV - ecommerce.currency}}",
    },
    { eventID: "{{DLV - ecommerce.transaction_id}}" },
  );
</script>
```

Use the same transaction ID as the `event_id` if Meta Conversions API is added
later, allowing browser/server deduplication.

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
7. In Meta Pixel Helper/Test Events, verify one Pixel initialization, SPA
   PageViews, and one Purchase.
8. Confirm the browser console has no CSP violations. The application policy
   explicitly permits GTM, Google Analytics/Ads, Meta, and the existing
   Firebase reCAPTCHA/auth connections without using a wildcard script source.

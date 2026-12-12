# Website tracking hardening

## Firebase Authentication and CSP

The browser Firebase Auth SDK used by the phone OTP and invisible reCAPTCHA
flow can load `https://apis.google.com/js/api.js` for its popup/redirect
resolver iframe. The site has no Google sign-in button, but its `getAuth`
initialization includes the browser resolver. The website CSP permits exactly
`https://apis.google.com` in `script-src` for this dependency. It does not add
`unsafe-eval` in production. A live OTP and reCAPTCHA check remains necessary.

## Analytics URLs and search text

`analyticsPageUrl` is the single formatter for ordinary `page_view` fields:
`page_path`, `page_location`, and the route-based `page_title`. It keeps known
static routes and replaces product, category and blog slugs with route
templates. Unknown routes become `/other`. It drops fragments and all query
parameters except approved `utm_source` and `utm_medium` values. The approved
source values are `google`, `facebook`, `instagram`, `meta`, `whatsapp`, and
`newsletter`; approved medium values are `cpc`, `paid_social`, `social`,
`email`, `organic`, and `referral`. Free-form campaign names, `utm_term`,
`utm_content`, `fbclid`, `gclid`, order numbers, `returnTo`, search text, and
unrecognized parameters are excluded from these data-layer URL fields.
Click IDs and campaign names need an agreed attribution/privacy contract before
they can be added to data-layer fields. The functional browser URL remains
unchanged, so other tools may still process approved attribution there.

The `search` event remains available for counts, without raw `search_term`.
The search-results list name is fixed. This avoids putting arbitrary names,
email addresses, phone numbers or OTPs entered into search into analytics
event fields. The Meta bridge still provides its origin-only `meta_page_url`.
These measures do **not** stop GTM, Meta, GA4, or CAPI scripts from reading
`document.location` or `document.referrer` directly. The SEO manager must
inspect actual vendor requests on `/payment/status`, `/auth`, search, and ad
landing URLs, and configure vendor-side URL handling as needed.

## External CAPI dependencies

The existing GTM Meta-enabled CAPI integration reportedly attempts these
connections. They are not allowed by the website CSP pending SEO manager
verification of their owner, purpose, payload, and necessity:

- `https://8b-ffbbe167ddcc42afb5f860276d91024e.ecs.us-west-2.on.aws/events?cee=no`
- `https://snofje0za8n8.cloud.run/events?cee=no`
- `https://unpkg.com/meta-capi-param-builder-clientjs/dist/clientParamBuilder.bundle.js`
- `https://cdn.jsdelivr.net/npm/meta-capi-param-builder-clientjs/dist/clientParamBuilder.bundle.js`

No replacement CAPI integration or non-Purchase event IDs were added.

## Configuration, testing and consent decisions

The local `NEXT_PUBLIC_GA4_ID` is `G-2ETW3C6D4D`; the reported GTM measurement
ID is `G-5C37DV2165`. Application code does not read this variable. The SEO
manager must confirm the intended production property before changing IDs.

For development and staging, use a separate GTM environment/container with
test GA4, Ads, and Meta destinations. As an additional GTM safeguard, require
the production hostname for production vendor tags. Do not rely on Meta traffic
permissions alone to isolate GA4, Ads, or CAPI. Keep production tracking active
on the production hostname.

The website has no explicit consent manager or tag gate. The owner and SEO
manager need to decide applicable consent categories, default state, storage,
withdrawal behavior, and how consent updates reach GTM and Meta before any
client implementation. A static privacy-policy page does not provide that
coordination.

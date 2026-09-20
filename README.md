# Harsh HasthKala — E-Commerce Website

## Project Handoff & Development Documentation

> **Purpose:** This document is the source of truth for continuing development in a new ChatGPT/Codex conversation.
> Read this entire document before suggesting code changes or generating Codex prompts.

---

# 1. Project Overview

We are building a production-grade, highly scalable and performance-focused e-commerce website for **Harsh HasthKala**.

The website is being rebuilt because the previous website was functional but the new version should provide a much better:

* Visual experience
* Mobile experience
* Performance
* Navigation
* Product discovery
* Checkout experience
* Scalability
* Maintainability
* API architecture

The design direction is:

* Minimalistic
* Elegant
* Premium
* Smooth
* Modern
* Aesthetic
* Fast
* Mobile-first
* Conversion-focused

Reference website:

`https://harshhasthkala.com/`

The new website should take inspiration from the existing company's branding/content but should **not simply copy the old UI**.

---

# 2. Technology Stack

## Frontend

* Next.js
* React
* TypeScript
* Tailwind CSS v4
* Redux / Redux Toolkit
* Axios
* Next.js App Router

## Backend

Separate application:

* NestJS
* MongoDB
* Mongoose
* TypeScript
* Swagger
* REST APIs

## Important Architecture Rule

### Frontend and backend are completely separate applications.

Frontend:

```text
Next.js
localhost:3000
```

Backend:

```text
NestJS
localhost:8080
```

The Next.js application must **never assume that it is also the backend**.

Backend API requests must go to:

```text
NEXT_PUBLIC_API_URL=http://localhost:8080
```

Never accidentally call:

```text
http://localhost:3000/api/...
```

unless a specific Next.js API route is intentionally created in the future.

---

# 3. Frontend Architecture

The frontend contains a centralized API architecture.

Current structure:

```text
src/
├── config/
│   └── env.ts
│
├── services/
│   ├── api/
│   │   ├── api.ts
│   │   ├── endpoints.ts
│   │   ├── errors.ts
│   │   └── types.ts
│   │
│   ├── product/
│   │   └── product.service.ts
│   │
│   └── category/
│       └── category.service.ts
│
├── components/
├── layouts/
├── features/
├── hooks/
└── ...
```

The exact project may contain additional directories, but this is the important architectural separation.

---

# 4. Environment Configuration

The frontend uses:

```env
NEXT_PUBLIC_API_URL=http://localhost:8080
```

and optionally:

```env
NEXT_PUBLIC_API_TIMEOUT_MS=15000
```

Current environment configuration concept:

```ts
function getPositiveNumber(
  value: string | undefined,
  fallback: number,
) {
  const parsed = Number(value);

  return Number.isFinite(parsed) && parsed > 0
    ? parsed
    : fallback;
}

function getRequiredPublicUrl(
  name: "NEXT_PUBLIC_API_URL",
): string {
  const value = process.env.NEXT_PUBLIC_API_URL?.trim();

  if (!value) {
    throw new Error(
      `${name} must be configured with the NestJS backend URL.`,
    );
  }

  return value.replace(/\/$/, "");
}

export const env = {
  apiUrl: getRequiredPublicUrl("NEXT_PUBLIC_API_URL"),

  apiTimeoutMs: getPositiveNumber(
    process.env.NEXT_PUBLIC_API_TIMEOUT_MS,
    15_000,
  ),
};
```

Therefore:

```text
NEXT_PUBLIC_API_URL
        ↓
src/config/env.ts
        ↓
Axios client
        ↓
NestJS :8080
```

Do not introduce hardcoded API URLs into components.

Bad:

```ts
axios.get("http://localhost:8080/products");
```

Also bad:

```ts
fetch("/api/products");
```

Preferred:

```ts
productService.getProducts(...)
```

which internally uses the centralized API client.

---

# 5. API Client Architecture

Axios is centralized under:

```text
src/services/api/
```

Current responsibilities:

### api.ts

Responsible for:

* Axios instance
* Base URL
* Timeout
* JSON headers
* Credentials configuration
* Request interceptor
* Response interceptor
* Bearer-token infrastructure
* AbortSignal support

### endpoints.ts

Central registry for backend routes.

No random endpoint strings should be scattered throughout components.

### errors.ts

Centralized API error normalization.

Components/services should not implement their own inconsistent API error parsing.

### types.ts

Contains generic request/response types.

The frontend should not invent backend response structures when the backend contract is already known.

---

# 6. Existing Backend API

The NestJS backend currently exposes public product and category APIs.

---

# 7. Product APIs

Base URL:

```text
http://localhost:8080/products
```

## Get products

```http
GET /products
```

Supports filtering, sorting and pagination.

The backend accepts options including:

```text
page
limit
search
category
rating
available
minPrice
maxPrice
sort
```

The backend applies:

```ts
status: PRODUCT_STATUS.ACTIVE
```

automatically.

---

## Featured products

```http
GET /products/featured
```

---

## New arrivals

```http
GET /products/new-arrivals
```

---

## Related products

```http
GET /products/related/:id
```

Important:

The backend product ID is MongoDB's:

```text
_id
```

It is NOT:

```text
id
```

Example:

```json
{
  "_id": "6a73663f7cbb0d019079045c"
}
```

Frontend code must account for this.

---

## Product by slug

```http
GET /products/:slug
```

Example:

```text
/products/affirmation-spiral-diary
```

---

# 8. Product Data Model

Public product data contains fields such as:

```text
_id
name
slug
shortDescription
longDescription
category
images
variants
attributes
customization
pricing
seo
tags
ratings
reviewCount
isAvailable
isFeatured
createdAt
updatedAt
```

Product images look conceptually like:

```ts
{
  url: string;
  altText?: string;
  position: number;
}
```

Variants contain:

```ts
{
  sku: string;
  attributes: Record<string, string>;
  price: number;
  imageUrl?: string;
  isActive: boolean;
}
```

The backend deliberately does not expose internal stock fields publicly.

---

# 9. Category APIs

Base URL:

```text
http://localhost:8080/categories
```

## All categories

```http
GET /categories
```

Returns active categories.

---

## Category tree

```http
GET /categories/tree
```

Returns hierarchical categories:

```text
Category
 ├── Child
 │    ├── Child
 │    └── Child
 └── Child
```

The backend creates this tree using:

```text
parent
ancestors
level
sortOrder
```

---

## Category details

```http
GET /categories/:slug
```

Example:

```text
/categories/mens-shoes
```

---

## Category children

```http
GET /categories/:slug/children
```

---

## Products inside category

```http
GET /categories/:slug/products
```

This is particularly important.

The backend automatically resolves the entire category subtree.

For example:

```text
Men
 ├── Shoes
 │    ├── Sneakers
 │    └── Formal Shoes
```

Requesting:

```text
/categories/men/products
```

can return products from the entire subtree.

Do not duplicate this subtree logic in the frontend.

---

# 10. Category Data Model

Public category fields include:

```text
_id
name
slug
description
image
seo
parent
ancestors
level
sortOrder
createdAt
updatedAt
```

Example:

```json
{
  "_id": "6a73440fab7e1a3e889ea169",
  "name": "Men",
  "slug": "men",
  "description": "...",
  "image": {
    "url": "...",
    "altText": "..."
  },
  "parent": null,
  "ancestors": [],
  "level": 0,
  "sortOrder": 1
}
```

Again:

```text
_id
```

is the canonical MongoDB identifier.

---

# 11. Tailwind / Design System

Tailwind CSS v4 has already been configured.

The design system is intended to have a **single source of truth for branding colors**.

Primary brand color:

```text
#bd1818
```

This represents the company's primary red.

Do NOT scatter:

```text
#bd1818
```

throughout components.

Colors should be defined centrally using CSS variables/design tokens.

This allows the brand palette to be changed later without modifying dozens of components.

---

# 12. Design Direction

The website should feel:

* Premium
* Elegant
* Minimal
* Spacious
* Smooth
* Modern
* Fast
* Trustworthy

Avoid:

* Excessive gradients
* Overly complicated animations
* Huge UI elements
* Unnecessary shadows
* Excessive rounded cards
* Generic template-like layouts
* Heavy JavaScript animations
* Layout shifts
* Slow image loading

The visual style should be inspired by premium modern e-commerce websites.

---

# 13. Header / Navigation

A responsive header has been implemented.

There are effectively separate desktop and mobile navigation experiences.

### Desktop

Designed for:

* Large screens
* Simple navigation
* Product/category discovery
* Account
* Cart
* Search

### Mobile

The mobile navbar design is intentionally different because mobile accounts for a major portion of expected traffic.

Mobile navigation should prioritize:

* Easy thumb interaction
* Minimal visual clutter
* Fast category access
* Search
* Cart
* Menu

Do not destroy the existing mobile design when modifying desktop navigation.

If header changes are requested, preserve the mobile implementation unless explicitly asked to change it.

---

# 14. Footer

A responsive footer has already been implemented.

Future changes should preserve:

* Brand identity
* Mobile responsiveness
* Accessibility
* Clean typography
* Minimalism

---

# 15. Home Page

The homepage has been redesigned around the company's aesthetic.

Important goals:

```text
Visual impact
+
Fast loading
+
Real backend data
+
Mobile responsiveness
+
Smooth transitions
```

The homepage should use actual backend products/categories rather than hardcoded dummy product data.

Images from the project's:

```text
public/
```

directory should be used for static brand assets such as:

* Logo
* Banners
* Decorative assets

Product/category images should preferably come from backend data.

---

# 16. Performance Philosophy

Performance is a first-class requirement.

The website should prioritize:

### Rendering

Use the appropriate combination of:

* Server Components
* Client Components only where necessary
* Streaming/loading states
* Dynamic imports only when useful

Avoid turning entire pages into Client Components unnecessarily.

---

### Images

Use Next.js image optimization where appropriate.

Avoid loading huge images when a smaller version is sufficient.

Always consider:

```text
width
height
sizes
priority
loading
```

appropriately.

Avoid layout shifts.

---

### JavaScript

Do not add unnecessary client-side dependencies.

Do not use heavy animation libraries for simple effects.

Prefer:

```css
transform
opacity
transition
```

for lightweight UI animations.

---

### API Calls

Do not repeatedly request the same backend data unnecessarily.

Prefer:

```text
server-side data fetching
+
appropriate caching
+
centralized service layer
```

where appropriate.

---

# 17. Product Page

A product detail page exists/has been implemented.

Route:

```text
/products/[slug]
```

The product is retrieved using:

```http
GET /products/:slug
```

Important debugging lesson:

The backend returns:

```text
_id
```

not:

```text
id
```

Therefore never write:

```ts
if (!product?.id) notFound();
```

unless the frontend explicitly maps `_id → id`.

Preferred:

```ts
if (!product?._id) notFound();
```

or consistently normalize API data once in the service layer.

Do not randomly mix `_id` and `id` throughout the UI.

---

# 18. Products Listing Page

Route:

```text
/products
```

The page uses the backend product listing API.

Filtering is performed through backend-supported parameters rather than filtering the entire catalog in the browser.

Backend-supported filtering includes:

```text
search
category
rating
available
minPrice
maxPrice
sort
pagination
```

The frontend should send these parameters to:

```text
http://localhost:8080/products
```

not:

```text
http://localhost:3000/products
```

---

# 19. Categories Pages

Two category experiences were planned/implemented:

### All Categories

```text
/categories
```

Should display:

* Category hierarchy
* Category cards
* Images
* Names
* Descriptions where useful
* Navigation into individual categories

### Specific Category

```text
/categories/[slug]
```

Should display:

* Category information
* Category image
* Child categories
* Products belonging to the category/subtree
* Product filtering/sorting where appropriate

The backend should remain responsible for determining which products belong to a category subtree.

---

# 20. Cart Architecture

There is currently **NO cart API in the NestJS backend**.

This is intentional.

The cart is entirely frontend-side.

Cart storage:

```text
localStorage
```

The cart must work:

```text
without authentication
```

and without any backend cart request.

Architecture:

```text
Product
   ↓
Add to Cart
   ↓
Redux state
   ↓
localStorage persistence
   ↓
Cart UI
```

The cart icon count must update immediately.

---

# 21. Cart Requirements

The cart should support:

* Add product
* Add specific variant
* Remove item
* Increase quantity
* Decrease quantity
* Clear cart
* Calculate item count
* Calculate subtotal
* Persist after page refresh
* Work for guest users
* Hydrate safely from localStorage
* Avoid hydration mismatch
* Update UI instantly

Cart should not call:

```text
/orders
```

or any other backend API merely to maintain cart state.

---

# 22. Cart Data Integrity

The cart should store enough product information to render quickly, but checkout must NOT trust frontend pricing.

The frontend cart may contain:

```text
productId
variantId
name
slug
image
quantity
selected variant information
display price
```

However:

> The backend is the final authority for product existence, availability, variant validity and pricing during order creation.

Never send frontend-calculated totals as trusted values.

---

# 23. Checkout Architecture

Checkout is intentionally a **modal**, not a separate page.

The user should remain on the shopping experience while checkout opens.

Example:

```text
Cart
 ↓
Checkout button
 ↓
Checkout modal
```

The checkout modal should be:

* Smooth
* Fast
* Responsive
* Mobile friendly
* Accessible
* Keyboard friendly
* Scroll-safe
* Easy to close
* Visually consistent with the website

---

# 24. Checkout Authentication Behavior

There are two checkout modes.

## Logged-in user

If authentication exists and the user is logged in:

Automatically prefill available customer information.

Potential information:

```text
Name
Phone
Email
Address
City
State
Postal Code
Country
```

The user should still be able to modify editable shipping/billing information where appropriate.

---

## Guest user

Guest users must manually enter required information.

The checkout must NOT require account creation.

This is intentional to reduce conversion friction.

---

# 25. Order Backend

The backend contains a production-ready order module.

Endpoint:

```http
POST /orders
```

Guest orders are supported.

---

# 26. Order Security

Guest orders use scoped access tokens.

Backend generates an access token.

Only a hash of the token is stored.

The system uses:

```text
HMAC-SHA-256
```

with:

```text
ORDER_ACCESS_SECRET
```

Only the raw token is returned in the creation response.

The frontend must securely retain the returned token if it needs to retrieve guest orders later.

---

# 27. Order Idempotency

Order creation requires:

```http
Idempotency-Key
```

The frontend must generate a UUID v4 for each new checkout submission.

For example:

```text
xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx
```

If a request is retried with the same idempotency key, the backend can return the original order rather than creating a duplicate.

This is critical for:

* Double clicks
* Network retries
* Mobile network instability
* Browser retries

---

# 28. Order API

Current backend APIs:

```http
POST /orders
```

Creates an order.

```http
GET /orders
```

Lists guest-scoped orders when supplied with the appropriate access token.

```http
GET /orders/:orderNumber
```

Retrieves a specific guest order using the access token.

---

# 29. Order Pricing Security

The backend does NOT trust:

```text
frontend subtotal
frontend discount
frontend shipping
frontend tax
frontend grand total
frontend unit price
```

The backend retrieves products itself.

It validates:

* Product exists
* Product is active
* Product is available
* Variant exists
* Variant is active

Then calculates pricing server-side.

Current pricing:

```text
discount = 0
shippingFee = 0
tax = 0
grandTotal = subtotal
```

Prices are represented internally using integer paise where applicable.

---

# 30. Order Snapshots

Orders contain immutable snapshots of purchased items.

An order item contains information such as:

```text
productId
variantId
sku
name
slug
imageUrl
quantity
unitPrice
pricing snapshot
subtotal
attributes
```

This means future product changes do not alter historical order information.

---

# 31. Current Payment Methods

The checkout currently exposes:

```text
cod
partial_cod
upi
```

COD uses the existing in-modal Order confirmation. UPI and Partial COD create one durable Order, save its guest access token and backend-provided amount allocation in recovery, initiate that same Order through the PhonePe-backed endpoint, and perform a full-page redirect to the returned `tokenUrl`. Partial COD collects exactly 30% online through UPI and leaves 70% for delivery; the frontend displays the backend's `onlineAmount` and `codAmount` without recalculation.

Canonical payment statuses are:

```text
pending
partially_paid
paid
failed
refunded
```

The technical gateway attempt states remain:

```text
CREATED
PENDING
COMPLETED
FAILED
EXPIRED
```

The only frontend return route is:

```text
/payment/status
```

It restores same-browser recovery and treats only the NestJS status response as payment authority. The redirect query is never proof of payment.

Customers never select “PhonePe”; historical `phonepe` records are displayed as UPI. PhonePe remains the gateway implementation and the backend route names stay unchanged. The integration uses no PhonePe SDK, iframe or browser popup. Refunds have no frontend UI and are handled through the PhonePe Merchant Dashboard/backend operational process.

---

# 32. Current Order Statuses

```text
pending
confirmed
shipped
delivered
cancelled
failed
returned
refunded
```

---

# 33. Order Number Format

Order numbers follow:

```text
ORD-YYYYMMDD-XXXXXXXXXXXX
```

with a random suffix.

Example:

```text
ORD-20260810-XXXXXXXXXXXX
```

---

# 34. Important Backend Principle

The frontend must follow the backend contract.

If the backend already provides:

```text
filtering
pagination
category subtree resolution
pricing
product validation
order validation
```

do not duplicate those responsibilities unnecessarily in Next.js.

Frontend responsibility:

```text
UI
UX
state
navigation
request orchestration
display
```

Backend responsibility:

```text
business rules
security
validation
pricing
database
authorization
data integrity
```

---

# 35. Current Development Status

## Completed

### Foundation

* Next.js application
* TypeScript
* Tailwind CSS v4
* Centralized design tokens
* Brand color system
* Responsive architecture

### Layout

* Header
* Desktop navbar
* Mobile navbar
* Footer
* Responsive layouts

### API architecture

* Axios client
* Environment configuration
* Endpoint registry
* Error handling
* Generic API types
* Product service
* Category service

### Product functionality

* Product API integration
* Product listing
* Product filtering
* Product detail
* Featured products
* New arrivals
* Related products

### Category functionality

* Category API integration
* Category listing
* Category tree
* Category detail
* Category children
* Category products

### Cart

* Redux cart state
* localStorage persistence
* Cart item count
* Guest cart
* Quantity management
* Cart UI

### Checkout

Backend:

* Guest order creation
* Access token security
* Idempotency
* Server-side pricing
* Product validation
* Order snapshots
* Guest order retrieval

Frontend:

* Checkout modal architecture
* Guest checkout
* Authenticated-user prefilling architecture
* COD, Partial COD and UPI selection
* Full-page UPI handoff through the PhonePe-backed endpoint
* Redux plus localStorage payment recovery
* Backend-authoritative `/payment/status` verification
* Visibility/offline-aware page-scoped polling
* Same-Order payment retry

---

# 36. Things NOT to Introduce Without Explicit Requirement

Do not automatically introduce:

* Cart backend API
* Redis
* Kafka
* Microservices
* GraphQL
* Additional payment gateways or provider SDKs
* Inventory reservation
* Coupons
* Notifications
* WebSockets
* Extra state management libraries
* Heavy animation libraries
* Next.js API proxy routes
* Duplicate API clients
* Duplicate product/category services

The project is intended to remain simple internally while being scalable externally.

---

# 37. Common Mistakes to Avoid

## Mistake 1 — Calling port 3000

Wrong:

```text
GET http://localhost:3000/api/products
```

Correct:

```text
GET http://localhost:8080/products
```

through the centralized API client.

---

## Mistake 2 — Using `id` instead of `_id`

Backend:

```json
{
  "_id": "..."
}
```

Do not assume:

```json
{
  "id": "..."
}
```

---

## Mistake 3 — Hardcoding product data

Do not create:

```ts
const products = [...]
```

when the actual backend endpoint exists.

Use the backend.

---

## Mistake 4 — Hardcoding colors

Do not scatter:

```text
#bd1818
```

through components.

Use centralized design tokens.

---

## Mistake 5 — Making everything a Client Component

Do not add:

```tsx
"use client";
```

unless client-side functionality is actually needed.

---

## Mistake 6 — Moving backend business logic to frontend

Do not calculate trusted order pricing on the frontend.

Do not determine authoritative product availability on the frontend.

---

## Mistake 7 — Breaking mobile while fixing desktop

Mobile and desktop navigation intentionally have different designs.

Always preserve the working mobile experience unless explicitly asked to change it.

---

# 38. Performance Requirements for Every Future Feature

Every new feature should consider:

### Network

* Minimize API calls
* Avoid duplicate requests
* Abort obsolete requests
* Use caching where appropriate

### Rendering

* Prefer Server Components
* Use Client Components only where interactive behavior requires them
* Avoid unnecessary re-renders

### Images

* Optimize images
* Use appropriate sizes
* Avoid layout shifts
* Lazy-load non-critical images

### Animations

Prefer:

```css
transform
opacity
```

Avoid expensive:

```text
layout-triggering animations
```

Animations should feel smooth, not flashy.

---

# 39. UX Requirements

Every user-facing feature should be:

* Responsive
* Keyboard accessible
* Touch friendly
* Fast
* Minimal
* Clear
* Visually consistent

Important states must be designed:

```text
loading
success
empty
error
disabled
```

Do not only implement the happy path.

---

# 40. Error Handling

API failures should be handled through the centralized API error system.

Do not create random error parsing logic inside components.

Examples:

```text
Product not found
Category not found
Network unavailable
Backend unavailable
Validation error
Request cancelled
```

should have appropriate UI behavior.

---

# 41. Loading UX

Avoid ugly full-page spinners wherever possible.

Prefer:

* Skeleton loaders
* Progressive rendering
* Subtle transitions
* Preserved layout
* Instant feedback

For interactive operations such as:

```text
Add to cart
Remove item
Checkout
Filter
```

provide immediate visual feedback.

---

# 42. Accessibility

Future UI must consider:

* Semantic HTML
* Keyboard navigation
* Focus management
* `aria-label`
* Dialog accessibility
* Button semantics
* Form labels
* Error messaging
* Color contrast
* Reduced motion preferences

Especially important for:

* Navbar
* Mobile menu
* Cart drawer
* Checkout modal
* Product gallery
* Filters

---

# 43. How to Work With Codex

This is extremely important.

Do NOT give Codex vague instructions such as:

> "Improve the product page."

Instead, provide:

1. Existing architecture
2. Exact feature
3. Exact files/components involved
4. Backend API contract
5. UX requirements
6. Performance requirements
7. Constraints
8. What must NOT be changed
9. Validation requirements

---

# 44. Recommended Codex Prompt Structure

Use this structure for future prompts:

```text
You are working inside the existing Next.js frontend of the
Harsh HasthKala ecommerce project.

IMPORTANT PROJECT RULES:
- Next.js frontend runs on localhost:3000.
- NestJS backend runs separately on localhost:8080.
- Backend URL comes from NEXT_PUBLIC_API_URL.
- Never create a Next.js API proxy unless explicitly requested.
- Use the existing centralized Axios/API service.
- Do not hardcode backend URLs.
- Do not invent backend endpoints.
- Use _id because MongoDB backend responses use _id.
- Preserve existing mobile and desktop designs unless explicitly asked.
- Follow the existing Tailwind design-token system.
- Primary brand color is controlled centrally.
- Do not introduce unnecessary dependencies.
- Performance is a first-class requirement.

TASK:
[EXACT TASK]

BACKEND CONTRACT:
[ENDPOINTS / RESPONSE SHAPE]

IMPLEMENTATION REQUIREMENTS:
- ...
- ...
- ...

UX REQUIREMENTS:
- ...
- ...
- ...

PERFORMANCE REQUIREMENTS:
- ...
- ...
- ...

DO NOT:
- ...
- ...
- ...

FILES TO INSPECT FIRST:
- ...
- ...

VALIDATION:
After implementation:
- Run TypeScript/build checks.
- Run ESLint.
- Check for broken imports.
- Check responsive behavior.
- Check that API requests use localhost:8080 through NEXT_PUBLIC_API_URL.
- Check that no dummy data remains.
- Summarize changed files and important architectural decisions.
```

---

# 45. Example of a Good Future Prompt

For example, if we want to improve product filtering:

```text
You are working inside the existing Next.js frontend of the
Harsh HasthKala ecommerce project.

IMPORTANT:
- Next.js frontend runs on localhost:3000.
- NestJS backend runs separately on localhost:8080.
- NEXT_PUBLIC_API_URL is the only source for the backend URL.
- Use the existing Axios client and product service.
- Do not create /api proxy routes.
- Do not hardcode localhost:8080.
- Do not invent backend APIs.
- Product IDs are returned as _id.
- Preserve the current visual design.
- Do not replace existing working mobile behavior.
- Do not introduce a new state-management library.

TASK:

Improve the existing /products filtering experience.

The backend endpoint is:

GET /products

Supported query parameters:

- page
- limit
- search
- category
- rating
- available
- minPrice
- maxPrice
- sort

Requirements:

1. Connect the UI filters to the existing product service.
2. Keep filter state synchronized with the URL search parameters.
3. Refresh product results when filters change.
4. Debounce search input.
5. Cancel obsolete requests using AbortSignal.
6. Preserve pagination.
7. Show a smooth loading state without causing layout jumps.
8. Show a clean empty state when no products match.
9. Keep the UI responsive on mobile.
10. Do not filter the complete product catalog locally.
11. Let the NestJS backend remain responsible for filtering.
12. Do not duplicate API logic inside components.

Performance:

- Avoid duplicate API requests.
- Avoid unnecessary Redux state if local component/URL state is sufficient.
- Keep expensive components memoized only where profiling/logic justifies it.
- Avoid unnecessary client-side rendering.

Before modifying anything, inspect the existing:
- product service
- API client
- endpoint registry
- products page
- product types
- filter components
- pagination implementation

Do not rewrite working architecture unnecessarily.

After implementation:
- Run TypeScript validation.
- Run ESLint.
- Run production build.
- Verify requests go to NEXT_PUBLIC_API_URL.
- Verify no request is sent to localhost:3000 for backend APIs.
- Summarize all changed files.
```

---

# 46. Recommended Development Workflow

For every new feature:

```text
1. Understand existing architecture
        ↓
2. Inspect relevant files
        ↓
3. Inspect backend API contract
        ↓
4. Decide server/client responsibility
        ↓
5. Implement smallest clean change
        ↓
6. Test API integration
        ↓
7. Test mobile
        ↓
8. Test desktop
        ↓
9. Test loading/error/empty states
        ↓
10. Run lint + TypeScript + build
```

Do not immediately rewrite existing components.

---

# 47. When Backend Changes Are Needed

If a frontend feature cannot be implemented correctly using the current API contract:

Do NOT make the frontend guess.

Instead:

```text
Frontend requirement
        ↓
Check existing NestJS endpoint
        ↓
If supported → implement frontend
        ↓
If unsupported → request backend change
```

Then update the frontend service after the backend contract is finalized.

---

# 48. Source of Truth Hierarchy

When there is conflicting information, use this priority:

```text
1. Actual NestJS API implementation
2. Actual frontend API service
3. Database/backend DTO/schema
4. Existing UI implementation
5. This documentation
6. Assumptions
```

Never rely on assumptions over actual code.

---

# 49. Most Important Project Rules

### Rule 1

Frontend and backend are separate.

```text
Next.js :3000
NestJS :8080
```

### Rule 2

Backend URL comes from:

```env
NEXT_PUBLIC_API_URL
```

### Rule 3

Use the existing centralized Axios architecture.

### Rule 4

Do not invent APIs.

### Rule 5

Use `_id`, not `id`, unless a deliberate normalization layer exists.

### Rule 6

Cart is localStorage + Redux only.

There is currently no cart backend.

### Rule 7

Order pricing is backend-authoritative.

### Rule 8

Guest checkout is supported.

### Rule 9

Checkout is a modal, not a page. UPI and Partial COD temporarily leave the site through a full-page PhonePe-gateway redirect; they never use a browser popup.

### Rule 10

Performance and mobile UX are first-class requirements.

### Rule 11

Do not break working mobile/desktop layouts when modifying the other.

### Rule 12

Brand colors must have one centralized source.

### Rule 13

Prefer existing architecture over introducing new abstractions.

### Rule 14

Do not add dependencies unless there is a clear reason.

### Rule 15

Every feature must handle loading, empty and error states.

---

# 50. Current Environment

Development:

```text
Frontend:
http://localhost:3000

Backend:
http://localhost:8080
```

Frontend environment:

```env
NEXT_PUBLIC_API_URL=http://localhost:8080
NEXT_PUBLIC_API_TIMEOUT_MS=15000
NEXT_PUBLIC_PHONEPE_STATUS_ROUTE=/payment/status
NEXT_PUBLIC_PHONEPE_REDIRECT_BEHAVIOR=full-page
NEXT_PUBLIC_PHONEPE_POLL_INTERVAL_MS=3000
NEXT_PUBLIC_PHONEPE_POLL_TIMEOUT_MS=120000
NEXT_PUBLIC_PHONEPE_RECOVERY_MAX_AGE_MS=86400000
```

`NEXT_PUBLIC_API_URL` is required. The remaining variables use the defaults shown. The live App Router return route is fixed at `/payment/status`, and redirect behavior is fixed to full-page navigation.

Backend deployment alignment:

```env
ORDER_ACCESS_SECRET=<configured in backend environment>
PHONEPE_REDIRECT_URL_BASE=http://localhost:3000/payment/status
```

The PhonePe webhook is backend-only at `POST /payments/phonepe/webhook`. Never place backend/PhonePe secrets in `NEXT_PUBLIC_*` variables and never commit secrets.

---

# 51. Future Development Areas

Likely future work includes:

```text
Authentication
User accounts
Wishlist
Search improvements
Advanced filters
Product reviews
Order history
Guest order tracking
Payment monitoring and operations
Inventory integration
Admin dashboard
Coupons
Shipping
Notifications
SEO improvements
Analytics
Performance optimization
Production deployment
```

These should be implemented incrementally rather than prematurely introducing unnecessary infrastructure.

---

# 52. Final Instruction for a New ChatGPT/Codex Session

When this document is pasted into a new conversation, the assistant should first understand the architecture and then work incrementally.

For every requested change:

* Inspect existing implementation first.
* Reuse existing services/components.
* Follow the current API architecture.
* Do not assume Next.js is the backend.
* Use `NEXT_PUBLIC_API_URL`.
* Respect the NestJS API contract.
* Preserve existing UX unless explicitly asked to redesign it.
* Prioritize mobile and performance.
* Avoid unnecessary dependencies.
* Do not introduce duplicate architecture.
* Provide a precise Codex prompt when requested.
* The Codex prompt should tell Codex to inspect existing files before changing anything.
* The prompt should explicitly state what must not be changed.
* The prompt should include backend endpoints when API integration is involved.
* The prompt should include validation requirements.

The goal is not merely to make the feature work.

The goal is to keep the entire e-commerce application:

**fast + scalable + maintainable + aesthetically consistent + API-driven + production-ready.**

---

# 53. UPI and Partial COD Frontend Handover

## Feature architecture

```text
Cart
  -> CheckoutModal (RHF/Zod + uploads)
  -> POST /orders (Idempotency-Key)
  -> save X-Order-Access-Token recovery
  -> POST /payments/phonepe/initiate
  -> window.location.href = tokenUrl
  -> /payment/status
  -> GET /payments/phonepe/status/:orderNumber
  -> canonical success or same-Order retry
```

The centralized Axios client, Redux store, existing cart persistence, checkout modal and Order service remain the architectural boundaries. Checkout submits `cod`, `partial_cod`, or `upi`; PhonePe is the gateway behind both online methods. Recovery is local to the browser and survives refresh/restart within the configured age. Polling exists only on the status page, pauses while hidden/offline, and keeps its original timeout budget.

Payment status and the Partial COD amount split are always backend-authoritative. Canonical statuses are `pending`, `partially_paid`, `paid`, `failed`, and `refunded`; `partially_paid` is terminal for Partial COD. The frontend never trusts redirect parameters, calculates the 30%/70% amounts, calls PhonePe status directly, creates a replacement Order during retry, or persists the private `tokenUrl`.

## Development setup

1. Configure `NEXT_PUBLIC_API_URL` for the NestJS backend.
2. Keep `NEXT_PUBLIC_PHONEPE_STATUS_ROUTE=/payment/status` and `NEXT_PUBLIC_PHONEPE_REDIRECT_BEHAVIOR=full-page`.
3. Configure optional polling/recovery timings only when the deployment has an explicit operational requirement.
4. Configure backend `PHONEPE_REDIRECT_URL_BASE` to the exact frontend `/payment/status` URL.
5. Start the applications separately with the frontend on port 3000 and backend on port 8080 for local development.

No PhonePe server credential belongs in the frontend environment.

## Payment verification commands

```powershell
npm run typecheck
npm run build
node tests/payment-regression.cjs
node tests/phonepe-checkout-regression.cjs
node tests/payment-status-regression.cjs
node tests/payment-resilience-regression.cjs
node tests/checkout-regression.cjs
node tests/checkout-discount-regression.cjs
node tests/product-workflow-regression.cjs
git diff --check
```

All payment-gateway tests use mocks. Real UPI and Partial COD sandbox transactions are manual deployment gates.

## Payment documentation

* [Authoritative frontend payment module](docs/payments/FRONTEND_PAYMENT_MODULE.md)
* [Go-live and rollback guide](docs/payments/FRONTEND_GO_LIVE_GUIDE.md)
* [Manual QA checklist](docs/payments/FRONTEND_PHONEPE_CHECKLIST.md)
* [Integration audit and phased plan](docs/payments/FRONTEND_PHONEPE_INTEGRATION_PLAN.md)
* [Append-only implementation log](docs/payments/FRONTEND_IMPLEMENTATION_LOG.md)

Use the go-live guide and QA checklist together for deployment sign-off.

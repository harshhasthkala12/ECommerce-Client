# Category routing architecture

Updated 2026-09-21. This replaces the singular-only routing decision in `frontend-category-refactor.md`; its API shape, hierarchy, and UI audit still apply.

## Audit and root cause

The App Router had `src/app/categories/page.tsx` for the tree listing and `src/app/category/[slug]` for every detail. It had no `src/app/categories/[slug]` detail route. `next.config.ts` declared a permanent redirect from `/categories/:slug` to `/category/:slug`, so Next returned HTTP 308 before any page component ran. No middleware or rewrite exists. `src/lib/category.ts` generated only singular detail URLs; data-driven cards, homepage circles, navigation, Hero, and PersonalizedBanner used it. The singular page then looked up the slug, rendered products for `level === 0`, and children for positive levels. The reported "We hit a snag" came from its route error boundary after the redirect, not from a Link or middleware redirect.

The live API currently returns `level: 1` for `gift-for-her` and `gift-for-him`, and `level: 0` for `acrylic-cassette-transparent` and `wallet-card`. The acrylic slug's category products endpoint currently returns HTTP 500. Its general product query by category ID returns an empty valid page. `GET /categories/tree` also currently returns HTTP 500, so the existing `/categories` error boundary appears after loading. These are upstream data/API failures separate from the frontend redirect.

## Routes and requests

| Frontend route       | Purpose                       | Data flow                                                      | UI                                                                                |
| -------------------- | ----------------------------- | -------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `/categories`        | All categories                | `GET /categories/tree`                                         | Tree grid, existing loading/error/empty states                                    |
| `/category/[slug]`   | Positive-level super category | `GET /categories/:slug`, then `GET /categories/:slug/children` | Existing hero, breadcrumb, direct child cards                                     |
| `/categories/[slug]` | Level-0 product category      | `GET /categories/:slug`, then `GET /categories/:slug/products` | Existing hero, product grid, search, sort, price/rating/stock filters, pagination |

The two detail routes use `CategoryDetailPage` for shared category lookup, metadata, hero, breadcrumb, and UI. Each route passes its own page kind. A level-0 record on the singular route, or a positive-level record on the plural route, reaches the not-found boundary. A missing category does the same. Other failures use the existing error boundary. Loading, error, and not-found UI is shared by route re-exports.

When the slug products endpoint returns a server error, the plural page uses the existing `GET /products?category=<category ID>` service with the same catalog query parameters. This keeps product controls usable while the acrylic slug API is failing. It does not invent products; the current acrylic fallback returns the "No products found" state. Non-server errors still reach the route error boundary.

## Link inventory

| Source                                                          | Category level               | Detail URL                    |
| --------------------------------------------------------------- | ---------------------------- | ----------------------------- |
| FeaturedCategories / CategoryCards circles                      | 0                            | `/categories/[slug]`          |
| OccasionCollections / CategoryCards grid                        | 1                            | `/category/[slug]`            |
| CategoryCard and CategoryGrid, including nested tree chips      | Each record's actual `level` | `categoryHref(slug, level)`   |
| Desktop Navigation, MegaMenu, MobileMenu dynamic category links | 0                            | `/categories/[slug]`          |
| Hero and PersonalizedBanner static `personalized` CTA           | Existing singular target     | `/category/personalized`      |
| ProductFilters general catalog radios                           | 0, using category IDs        | `/products?category=<ID>`     |
| ProductFilters on a detail page                                 | Category selection hidden    | Stays on `/categories/[slug]` |

Header mounts the desktop and mobile navigation; MegaMenu renders the dynamic links supplied by `useCategoryNavigation`. The top-level Categories navigation item, breadcrumb, and "browse all" links remain `/categories`. The static marketing `/collections/*` and `/occasions/*` links are unrelated to category detail routing. There is no `/category` index page in the current App Router.

The static `/category/personalized` CTA remains as it was; the live category API currently returns 404 for that slug. It is not a level-0 link generated from category data.

`categoryHref(slug, level)` encodes the slug and selects plural for `level === 0`, singular otherwise. The only frontend redirect from `/categories/:slug` was removed from `next.config.ts`; no unrelated redirects were present.

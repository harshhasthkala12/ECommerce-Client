# Product module

The Website Server is the canonical source for products. Every endpoint returns an envelope with `success`, `timestamp`, and `data`; Axios consumers read the payload from `response.data.data`. List endpoints place `products` and `pagination` inside that payload. Pagination contains `page`, `limit`, `total`, and `totalPages`.

## Canonical contract

`Product` contains `_id`, `productId`, `name`, `slug`, optional descriptions, `category`, `images`, `variants`, `attributes`, `customization`, `pricing`, `seo`, `tags`, `ratings`, `reviewCount`, availability and featured flags, and timestamps. Client normalization and legacy aliases are not used.

Images contain `url`, optional `altText`, and `position`. All galleries, cards, search results, and metadata sort ascending by `position`; the first image is the initial display.

Variants contain `sku`, an attribute record, `price`, optional `imageUrl`, and `isActive`. The product page selects the first active variant. It derives one option group per attribute key, supports arbitrary combinations, and selects only active variants. Selecting a variant updates its price, SKU, and gallery image.

## Customization

The `customization` object enables `text`, `images`, and `spotifyLink` independently. The browser renders only enabled controls. Message input uses the UI character limit, image input keeps a data URL preview locally, and Spotify input accepts song or playlist URLs.

Customization is never sent during product browsing. It is saved automatically under `product-customization-{productId}` as:

```json
{
  "selectedVariantSku": "SKU",
  "message": "",
  "spotifyLink": "",
  "uploadedImage": null
}
```

Resetting customization, removing the product from the cart, clearing the cart, or completing checkout removes the product storage entry. Cart items retain `productId`, `variantSku`, and local customization; checkout is the first server request that includes it.

## Errors and SEO

Error handling branches on stable error codes: missing products use the not-found route, validation failures render beside their field, conflicts use a toast, and internal errors use the generic error boundary. Metadata uses SEO title, description, and keywords, falling back to product name, short description, and tags.

All pre-canonical product fields and their normalization paths have been removed.

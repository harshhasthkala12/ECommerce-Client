import type { CartItem, Product, ProductVariant } from "@/types";

export function getDefaultCartVariant(product: Product) {
  return product.variants.find((variant) => variant.isActive);
}

export function createCartItem(
  product: Product,
  selectedVariant?: ProductVariant,
): CartItem | null {
  const needsVariant = product.variants.length > 0;
  const price = selectedVariant?.price ?? product.pricing;

  if (
    !product.isAvailable ||
    (needsVariant && !selectedVariant?.isActive) ||
    !product.id ||
    !product.name ||
    !product.slug ||
    !Number.isFinite(price) ||
    price < 0
  ) {
    return null;
  }

  return {
    productId: product.id,
    variantSku: selectedVariant?.sku,
    quantity: 1,
    product: {
      name: product.name,
      slug: product.slug,
      image: selectedVariant?.imageUrl ?? product.images[0]?.url,
      price: product.pricing,
    },
    selectedVariant: selectedVariant
      ? {
          id: selectedVariant.id,
          sku: selectedVariant.sku,
          name: selectedVariant.name,
          attributes: selectedVariant.attributes,
          price: selectedVariant.price,
          compareAtPrice: selectedVariant.compareAtPrice,
          imageUrl: selectedVariant.imageUrl,
        }
      : undefined,
  };
}

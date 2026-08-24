import type { CartItem, Product, ProductVariant } from "@/types";
import type { StoredProductCustomization } from "@/features/products";

export function getDefaultCartVariant(product: Product) {
  return product.variants.find((variant) => variant.isActive);
}

export function createCartItem(
  product: Product,
  selectedVariant?: ProductVariant,
  customization?: StoredProductCustomization,
): CartItem | null {
  const needsVariant = product.variants.length > 0;
  const price = selectedVariant?.price ?? product.pricing;

  if (
    !product.isAvailable ||
    (needsVariant && !selectedVariant?.isActive) ||
    !product.productId ||
    !product.name ||
    !product.slug ||
    !Number.isFinite(price) ||
    price < 0
  ) {
    return null;
  }

  return {
    productId: product.productId,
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
          sku: selectedVariant.sku,
          name: selectedVariant.name,
          attributes: selectedVariant.attributes,
          price: selectedVariant.price,
          imageUrl: selectedVariant.imageUrl,
        }
      : undefined,
    customization: { message: customization?.message ?? "", spotifyLink: customization?.spotifyLink ?? "", image: customization?.uploadedImage ?? null },
  };
}

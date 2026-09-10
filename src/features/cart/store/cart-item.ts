import type { CartItem, Product, ProductVariant } from "@/types";
import { sortProductImages } from "@/types/product";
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
  const productId = product.productId || product._id;

  if (!product._id) {
    if (process.env.NODE_ENV === "development")
      console.debug(
        "[cart] Rejected product: canonical _id is missing.",
        product,
      );
    return null;
  }
  if (!product.isAvailable) {
    if (process.env.NODE_ENV === "development")
      console.debug("[cart] Rejected product: isAvailable is false.", {
        productId,
      });
    return null;
  }
  if (needsVariant && !selectedVariant) {
    if (process.env.NODE_ENV === "development")
      console.debug(
        "[cart] Rejected product: variants exist but none is selected.",
        { productId },
      );
    return null;
  }
  if (needsVariant && !selectedVariant?.isActive) {
    if (process.env.NODE_ENV === "development")
      console.debug("[cart] Rejected product: selected variant is inactive.", {
        productId,
        variantSku: selectedVariant?.sku,
      });
    return null;
  }

  return {
    ...(customization &&
    ((product.customization.text && customization.text.trim()) ||
      (product.customization.images && customization.images.length) ||
      (product.customization.spotifyLink && customization.spotifyLink.trim()))
      ? { id: crypto.randomUUID() }
      : {}),
    productId,
    variantId: selectedVariant?._id,
    variantSku: selectedVariant?.sku,
    quantity: 1,
    product: {
      name: product.name,
      slug: product.slug,
      image:
        selectedVariant?.imageUrl ?? sortProductImages(product.images)[0]?.url,
      price,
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
    customization: {
      ...(product.customization.text && customization?.text.trim()
        ? { text: customization.text.trim() }
        : {}),
      ...(product.customization.images && customization?.images.length
        ? { images: customization.images }
        : {}),
      ...(product.customization.spotifyLink && customization?.spotifyLink.trim()
        ? { spotifyLink: customization.spotifyLink.trim() }
        : {}),
    },
  };
}

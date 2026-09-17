import type { CartItem, Product, ProductVariant } from "@/types";
import {
  getProductImage,
  getProductPrice,
  getSelectableVariants,
  isProductPrice,
  PRODUCT_IMAGE_PLACEHOLDER,
} from "@/lib/product";
import type { StoredProductCustomization } from "@/features/products";

export function getDefaultCartVariant(product: Product) {
  return getSelectableVariants(product.variants)[0];
}

export function getCartItemPrice(item: CartItem) {
  return item.selectedVariant?.price ?? item.product.price;
}

export function getCartItemImage(item: CartItem) {
  return (
    item.selectedVariant?.imageUrl ||
    item.product.image ||
    PRODUCT_IMAGE_PLACEHOLDER
  );
}

export function createCartItem(
  product: Product,
  selectedVariant?: ProductVariant,
  customization?: StoredProductCustomization,
): CartItem | null {
  const needsVariant = product.variants.length > 0;
  const variant = selectedVariant
    ? getSelectableVariants(product.variants).find(
        (candidate) => candidate.sku === selectedVariant.sku,
      )
    : undefined;
  const price = getProductPrice(product, variant);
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
  if ((selectedVariant && !variant) || (needsVariant && !variant)) {
    if (process.env.NODE_ENV === "development")
      console.debug("[cart] Rejected product: selected variant is inactive.", {
        productId,
        variantSku: selectedVariant?.sku,
      });
    return null;
  }

  if (!isProductPrice(price) || !productId.trim()) return null;

  return {
    productId,
    variantSku: variant?.sku,
    quantity: 1,
    product: {
      name: product.name,
      slug: product.slug,
      image: getProductImage(product, variant),
      price,
    },
    selectedVariant: variant
      ? {
          sku: variant.sku,
          name: variant.name,
          attributes: { ...variant.attributes },
          price,
          imageUrl: variant.imageUrl,
        }
      : undefined,
    customization: {
      ...(product.customization.text && customization?.text.trim()
        ? { text: customization.text.trim() }
        : {}),
      ...(product.customization.images && customization?.images.length
        ? { images: [...customization.images] }
        : {}),
      ...(product.customization.spotifyLink && customization?.spotifyLink.trim()
        ? { spotifyLink: customization.spotifyLink.trim() }
        : {}),
    },
  };
}

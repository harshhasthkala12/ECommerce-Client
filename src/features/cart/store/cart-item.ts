import type { CartItem, Product, ProductVariant } from "@/types";
import {
  getProductImage,
  getProductPrice,
  getSelectableVariants,
  isProductPrice,
  PRODUCT_IMAGE_PLACEHOLDER,
} from "@/lib/product";
import type { StoredProductCustomization } from "@/features/products";
import { createCartLineId } from "./cart-identity";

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
  const variant = selectedVariant
    ? getSelectableVariants(product.variants).find(
        (candidate) => candidate.sku === selectedVariant.sku,
      )
    : undefined;
  const price = getProductPrice(product, variant);
  const productId = product._id;

  if (!/^[a-f\d]{24}$/i.test(product._id)) {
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
  // All orders select a catalog SKU, including default options.
  if (!selectedVariant) {
    if (process.env.NODE_ENV === "development")
      console.debug("[cart] Rejected product: no variant is selected.", {
        productId,
      });
    return null;
  }
  if (!variant) {
    if (process.env.NODE_ENV === "development")
      console.debug("[cart] Rejected product: selected variant is inactive.", {
        productId,
        variantSku: selectedVariant?.sku,
      });
    return null;
  }

  if (!isProductPrice(price) || !productId.trim()) return null;

  const item: CartItem = {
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
        ? { text: customization.text }
        : {}),
      ...(product.customization.images && customization?.images.length
        ? { images: [...customization.images] }
        : {}),
      ...(product.customization.spotifyLink && customization?.spotifyLink.trim()
        ? { spotifyLink: customization.spotifyLink.trim() }
        : {}),
    },
  };
  item.id = createCartLineId(item);
  return item;
}

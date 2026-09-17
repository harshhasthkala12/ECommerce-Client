import type { CartCustomization, CartItem } from "@/types/cart";

/** Fixed field order, preserving meaningful text and image order. No browser side effects. */
export function customizationSignature(custom?: CartCustomization): string {
  return JSON.stringify([
    custom?.text?.trim() ? custom.text : "",
    custom?.images ?? [],
    custom?.spotifyLink ?? "",
  ]);
}

/** Two independent 32-bit streams; exact signatures are also checked before merging. */
export function customizationHash(custom?: CartCustomization): string {
  const signature = customizationSignature(custom);
  let left = 0x811c9dc5;
  let right = 0x9e3779b9;
  for (let index = 0; index < signature.length; index++) {
    const code = signature.charCodeAt(index);
    left = Math.imul(left ^ code, 0x01000193);
    right = Math.imul(right ^ code, 0x85ebca6b);
  }
  return [left, right]
    .map((value) => (value >>> 0).toString(16).padStart(8, "0"))
    .join("");
}

export function createCartLineId(
  item: Pick<
    CartItem,
    "productId" | "variantSku" | "selectedVariant" | "customization"
  >,
): string {
  const variant = item.selectedVariant?.sku ?? item.variantSku ?? "base";
  return `${item.productId}::${variant}::${customizationHash(item.customization)}`;
}

export const getCartItemKey = (
  item: Pick<CartItem, "productId"> & Partial<CartItem>,
) => item.id ?? createCartLineId(item);

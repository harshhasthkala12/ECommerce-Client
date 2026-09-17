import type { Product, ProductVariant } from "@/types/product";
import { sortProductImages } from "@/types/product";

export const PRODUCT_IMAGE_PLACEHOLDER = "/images/utils/no-image.jpg";

export function isProductPrice(value: unknown): value is number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0)
    return false;
  const paise = Math.round(value * 100);
  return Number.isSafeInteger(paise) && Math.abs(value * 100 - paise) <= 1e-7;
}

export const productCurrency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function getProductPrice(product: Product, variant?: ProductVariant) {
  // Variant price is optional in the backend; only an omitted price inherits base pricing.
  return variant?.price ?? product.pricing;
}

export function getSelectableVariants(variants: ProductVariant[]) {
  const active = variants.filter(
    (variant) => variant.isActive && variant.sku.trim(),
  );
  const counts = new Map<string, number>();
  active.forEach((variant) =>
    counts.set(variant.sku, (counts.get(variant.sku) ?? 0) + 1),
  );
  // An ambiguous SKU cannot identify a variant in state, persistence, or a cart line.
  return active.filter((variant) => counts.get(variant.sku) === 1);
}

export function getProductImage(product: Product, variant?: ProductVariant) {
  return (
    variant?.imageUrl ||
    sortProductImages(product.images)[0]?.url ||
    PRODUCT_IMAGE_PLACEHOLDER
  );
}

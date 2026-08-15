import type { CartItem } from "@/types";
import { CART_MAX_QUANTITY, getCartItemKey } from "./cart-slice";

export const CART_STORAGE_KEY = "hhk-cart";
export const CART_STORAGE_VERSION = 1;

const validText = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;
const validPrice = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;

function parseItem(value: unknown): CartItem | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Record<string, unknown>;
  const product = item.product as Record<string, unknown> | undefined;
  if (
    !validText(item.productId) ||
    !product ||
    !validText(product.name) ||
    !validText(product.slug) ||
    !validPrice(product.price)
  )
    return null;
  if (!Number.isFinite(item.quantity) || (item.quantity as number) < 1)
    return null;
  if (item.variantSku !== undefined && !validText(item.variantSku)) return null;
  const selected = item.selectedVariant as Record<string, unknown> | undefined;
  if (
    item.variantSku &&
    (!selected || selected.sku !== item.variantSku || !validText(selected.name))
  )
    return null;
  return {
    productId: item.productId,
    variantSku: item.variantSku as string | undefined,
    quantity: Math.min(CART_MAX_QUANTITY, Math.trunc(item.quantity as number)),
    product: {
      name: product.name,
      slug: product.slug,
      image: validText(product.image) ? product.image : undefined,
      price: product.price,
      compareAtPrice: validPrice(product.compareAtPrice)
        ? product.compareAtPrice
        : undefined,
    },
    selectedVariant:
      item.variantSku && selected
        ? {
            id: validText(selected.id) ? selected.id : "",
            sku: selected.sku as string,
            name: selected.name as string,
            attributes:
              selected.attributes &&
              typeof selected.attributes === "object" &&
              !Array.isArray(selected.attributes)
                ? (selected.attributes as Record<string, string>)
                : {},
            price: validPrice(selected.price) ? selected.price : undefined,
            compareAtPrice: validPrice(selected.compareAtPrice)
              ? selected.compareAtPrice
              : undefined,
            imageUrl: validText(selected.imageUrl)
              ? selected.imageUrl
              : undefined,
          }
        : undefined,
  };
}

export function readCartStorage(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const data = JSON.parse(raw) as { version?: unknown; items?: unknown };
    if (data.version !== CART_STORAGE_VERSION || !Array.isArray(data.items))
      return [];
    const merged = new Map<string, CartItem>();
    for (const value of data.items) {
      const item = parseItem(value);
      if (!item) continue;
      const key = getCartItemKey(item);
      const existing = merged.get(key);
      if (existing)
        existing.quantity = Math.min(
          CART_MAX_QUANTITY,
          existing.quantity + item.quantity,
        );
      else merged.set(key, item);
    }
    return [...merged.values()];
  } catch {
    return [];
  }
}

export function writeCartStorage(items: CartItem[]) {
  try {
    window.localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify({ version: CART_STORAGE_VERSION, items }),
    );
  } catch {
    /* Storage may be unavailable or full. */
  }
}

import type { CartItem } from "@/types";
import { normalizeCustomization } from "@/features/products/product-customization.storage";
import { CART_MAX_QUANTITY, getCartItemKey } from "./cart-slice";

export const CART_STORAGE_KEY = "hhk-cart";
export const CART_STORAGE_VERSION = 1;

const validText = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;
const validPrice = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;

function parseItem(value: unknown): CartItem | null {
  if (!value || typeof value !== "object") {
    if (process.env.NODE_ENV === "development")
      console.debug("[cart-storage] Ignored a non-object cart entry.", value);
    return null;
  }
  const item = value as Record<string, unknown>;
  const product = item.product as Record<string, unknown> | undefined;
  if (
    !validText(item.productId) ||
    !product ||
    !validText(product.name) ||
    !validText(product.slug) ||
    !validPrice(product.price)
  ) {
    if (process.env.NODE_ENV === "development")
      console.debug("[cart-storage] Ignored an invalid cart snapshot.", {
        item,
        product,
      });
    return null;
  }
  if (!Number.isFinite(item.quantity) || (item.quantity as number) < 1) {
    if (process.env.NODE_ENV === "development")
      console.debug(
        "[cart-storage] Ignored an entry with invalid quantity.",
        item,
      );
    return null;
  }
  if (item.variantSku !== undefined && !validText(item.variantSku)) {
    if (process.env.NODE_ENV === "development")
      console.debug(
        "[cart-storage] Ignored an entry with invalid variant SKU.",
        item,
      );
    return null;
  }
  const selected = item.selectedVariant as Record<string, unknown> | undefined;
  if (item.variantSku && (!selected || selected.sku !== item.variantSku)) {
    if (process.env.NODE_ENV === "development")
      console.debug(
        "[cart-storage] Ignored an entry whose selected variant does not match its SKU.",
        item,
      );
    return null;
  }
  return {
    id: validText(item.id) ? item.id : undefined,
    productId: item.productId,
    variantId: validText(item.variantId) ? item.variantId : undefined,
    variantSku: item.variantSku as string | undefined,
    quantity: Math.min(CART_MAX_QUANTITY, Math.trunc(item.quantity as number)),
    product: {
      name: product.name,
      slug: product.slug,
      image: validText(product.image) ? product.image : undefined,
      price: product.price,
    },
    selectedVariant:
      item.variantSku && selected
        ? {
            sku: selected.sku as string,
            name: selected.name as string,
            attributes:
              selected.attributes &&
              typeof selected.attributes === "object" &&
              !Array.isArray(selected.attributes)
                ? (selected.attributes as Record<string, string>)
                : {},
            price: validPrice(selected.price) ? selected.price : undefined,
            imageUrl: validText(selected.imageUrl)
              ? selected.imageUrl
              : undefined,
          }
        : undefined,
    customization: normalizeCustomization(item.customization),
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
      if (!item.id && Object.keys(item.customization ?? {}).length)
        item.id = crypto.randomUUID();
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
  } catch (error) {
    if (process.env.NODE_ENV === "development")
      console.debug("[cart-storage] Failed to read cart localStorage.", error);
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
    throw new Error(
      "Your bag could not be saved in this browser. Choose smaller customization images or free some browser storage, then try again.",
    );
  }
}

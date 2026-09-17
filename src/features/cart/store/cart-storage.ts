import type { CartItem } from "@/types";
import { normalizeCustomization } from "@/features/products/product-customization.storage";
import { CART_MAX_QUANTITY, getCartItemKey } from "./cart-slice";
import { isProductPrice } from "@/lib/product";
import { createCartLineId, customizationSignature } from "./cart-identity";

export const CART_STORAGE_KEY = "hhk-cart";
export const CART_STORAGE_VERSION = 3;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const validText = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;
const validPrice = isProductPrice;

function savedImage(value: unknown): string | undefined {
  if (!validText(value)) return undefined;
  if (
    /^\/(?!\/)/.test(value) ||
    /^data:image\/(jpeg|png|webp|gif);base64,/i.test(value)
  )
    return value;
  try {
    return ["http:", "https:"].includes(new URL(value).protocol)
      ? value
      : undefined;
  } catch {
    return undefined;
  }
}

function primarySavedImage(value: unknown): string | undefined {
  if (!Array.isArray(value)) return undefined;
  return value
    .filter(isRecord)
    .filter((image) => savedImage(image.url))
    .sort(
      (left, right) =>
        (typeof left.position === "number" ? left.position : 0) -
        (typeof right.position === "number" ? right.position : 0),
    )
    .map((image) => savedImage(image.url))[0];
}

function parseItem(value: unknown): CartItem | null {
  if (!isRecord(value)) {
    if (process.env.NODE_ENV === "development")
      console.debug("[cart-storage] Ignored a non-object cart entry.", value);
    return null;
  }
  const item = value;
  const product = isRecord(item.product) ? item.product : undefined;
  const selected = isRecord(item.selectedVariant)
    ? item.selectedVariant
    : undefined;
  const productId = validText(item.productId)
    ? item.productId
    : product && validText(product.productId)
      ? product.productId
      : product && validText(product._id)
        ? product._id
        : undefined;
  const selectedPrice = selected?.price;
  if (selectedPrice !== undefined && !validPrice(selectedPrice)) return null;
  const price = selectedPrice ?? product?.price ?? product?.pricing;
  if (
    !productId ||
    !product ||
    !validText(product.name) ||
    !validText(product.slug) ||
    !validPrice(price)
  ) {
    if (process.env.NODE_ENV === "development")
      console.debug("[cart-storage] Ignored an invalid cart snapshot.", {
        item,
        product,
      });
    return null;
  }
  if (
    typeof item.quantity !== "number" ||
    !Number.isFinite(item.quantity) ||
    item.quantity < 1
  ) {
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
  const variantSku =
    selected && validText(selected.sku)
      ? selected.sku
      : validText(item.variantSku)
        ? item.variantSku
        : undefined;
  if (selected && !validText(selected.sku)) return null;
  const attributes: Record<string, string> = {};
  if (isRecord(selected?.attributes)) {
    for (const [name, value] of Object.entries(selected.attributes))
      if (typeof value === "string") attributes[name] = value;
  }
  const variantImage = savedImage(selected?.imageUrl);
  const image =
    variantImage ||
    savedImage(product.image) ||
    primarySavedImage(product.images);
  const parsed: CartItem = {
    productId,
    variantSku,
    quantity: Math.min(CART_MAX_QUANTITY, Math.trunc(item.quantity)),
    product: {
      name: product.name,
      slug: product.slug,
      image,
      price,
    },
    selectedVariant:
      selected && validText(selected.sku)
        ? {
            sku: selected.sku,
            name: validText(selected.name) ? selected.name : selected.sku,
            attributes,
            price,
            imageUrl: variantImage,
          }
        : undefined,
    customization: normalizeCustomization(item.customization),
  };
  const generatedId = createCartLineId(parsed);
  const prefix = generatedId.slice(0, generatedId.lastIndexOf("::") + 2);
  // Preserve the pre-upload identity through reload, but do not trust arbitrary old IDs.
  parsed.id =
    typeof item.id === "string" &&
    item.id.startsWith(prefix) &&
    /^[a-f\d]{16}(?::\d+)?$/.test(item.id.slice(prefix.length))
      ? item.id
      : generatedId;
  return parsed;
}

export function readCartStorage(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const data: unknown = JSON.parse(raw);
    const values = Array.isArray(data)
      ? data
      : isRecord(data) &&
          (data.version === 1 ||
            data.version === 2 ||
            data.version === CART_STORAGE_VERSION ||
            data.version === undefined) &&
          Array.isArray(data.items)
        ? data.items
        : [];
    const merged = new Map<string, CartItem>();
    for (const value of values) {
      const item = parseItem(value);
      if (!item) continue;
      let key = getCartItemKey(item);
      const existing = merged.get(key);
      if (
        existing &&
        customizationSignature(existing.customization) ===
          customizationSignature(item.customization)
      ) {
        item.quantity = Math.min(
          CART_MAX_QUANTITY,
          existing.quantity + item.quantity,
        );
      } else if (existing) {
        let suffix = 1;
        const original = key;
        while (merged.has(key)) key = `${original}:${suffix++}`;
        item.id = key;
      }
      // Only identical line identities/customizations merge. Independent recipients survive.
      merged.set(key, item);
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

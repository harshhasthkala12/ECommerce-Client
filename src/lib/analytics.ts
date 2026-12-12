import type { CartItem, OrderResponse, Product, ProductVariant } from "@/types";
import { getCartItemPrice } from "@/features/cart/store/cart-item";
import { getProductPrice, getSelectableVariants } from "@/lib/product";
import { pushEvent } from "@/lib/gtm";

export const ANALYTICS_CURRENCY = "INR";

export interface AnalyticsItem {
  item_id: string;
  item_name: string;
  item_category?: string;
  item_variant?: string;
  item_list_id?: string;
  item_list_name?: string;
  index?: number;
  price: number;
  quantity?: number;
}

export type EcommerceEventName =
  | "view_item"
  | "view_item_list"
  | "add_to_wishlist"
  | "add_to_cart"
  | "remove_from_cart"
  | "begin_checkout"
  | "purchase";

const PURCHASE_STORAGE_KEY = "hhk.analytics.purchases.v1";
const PENDING_PURCHASE_STORAGE_KEY = "hhk.analytics.pending_purchases.v1";
const PENDING_PURCHASE_MAX_AGE_MS = 24 * 60 * 60_000;
const PENDING_PURCHASE_LIMIT = 10;
const trackedPurchases = new Set<string>();

export interface PurchaseAnalyticsSnapshot {
  orderNumber: string;
  value: number;
  currency: OrderResponse["pricing"]["currency"];
  shipping: number;
  items: AnalyticsItem[];
  timestamp: number;
}

export function getPurchaseEventId(orderNumber: string): string {
  return `purchase_${orderNumber}`;
}

function validPrice(value: number): number {
  return Number.isFinite(value) && value >= 0 ? value : 0;
}

export function productToAnalyticsItem(
  product: Product,
  options: {
    variant?: ProductVariant;
    quantity?: number;
    index?: number;
    itemListId?: string;
    itemListName?: string;
  } = {},
): AnalyticsItem {
  const variant = options.variant ?? getSelectableVariants(product.variants)[0];

  return {
    item_id: variant?.sku || product.productId || product._id,
    item_name: product.name,
    ...(product.category ? { item_category: product.category } : {}),
    ...(variant?.sku ? { item_variant: variant.sku } : {}),
    ...(options.itemListId ? { item_list_id: options.itemListId } : {}),
    ...(options.itemListName ? { item_list_name: options.itemListName } : {}),
    ...(options.index !== undefined ? { index: options.index } : {}),
    price: validPrice(getProductPrice(product, variant)),
    ...(options.quantity !== undefined ? { quantity: options.quantity } : {}),
  };
}

export function cartItemToAnalyticsItem(
  item: CartItem,
  quantity = item.quantity,
): AnalyticsItem {
  return {
    item_id: item.variantSku || item.productId,
    item_name: item.product.name,
    ...(item.variantSku ? { item_variant: item.variantSku } : {}),
    price: validPrice(getCartItemPrice(item)),
    quantity,
  };
}

export function orderItemToAnalyticsItem(
  item: OrderResponse["items"][number],
): AnalyticsItem {
  return {
    item_id: item.variantSnapshot.sku,
    item_name: item.variantSnapshot.name,
    item_variant: item.variantSnapshot.sku,
    price: validPrice(item.variantSnapshot.price),
    quantity: item.quantity,
  };
}

export function trackEcommerceEvent(
  event: EcommerceEventName,
  ecommerce: Record<string, unknown>,
): void {
  // Clear the previous ecommerce object so GTM never merges stale item data.
  pushEvent({ ecommerce: null });
  pushEvent({ event, ecommerce });
}

export function trackCartEvent(
  event: "add_to_cart" | "remove_from_cart" | "begin_checkout",
  items: CartItem[],
): void {
  const analyticsItems = items.map((item) => cartItemToAnalyticsItem(item));
  const value = analyticsItems.reduce(
    (total, item) => total + item.price * (item.quantity ?? 1),
    0,
  );

  trackEcommerceEvent(event, {
    currency: ANALYTICS_CURRENCY,
    value,
    items: analyticsItems,
  });
}

function hasTrackedPurchase(transactionId: string): boolean {
  if (trackedPurchases.has(transactionId)) return true;

  try {
    const stored: unknown = JSON.parse(
      window.localStorage.getItem(PURCHASE_STORAGE_KEY) ?? "[]",
    );
    if (Array.isArray(stored) && stored.includes(transactionId)) {
      trackedPurchases.add(transactionId);
      return true;
    }
  } catch {
    // The in-memory set still protects the current page if storage is blocked.
  }

  return false;
}

function rememberPurchase(transactionId: string): void {
  trackedPurchases.add(transactionId);

  try {
    const stored: unknown = JSON.parse(
      window.localStorage.getItem(PURCHASE_STORAGE_KEY) ?? "[]",
    );
    const transactionIds = Array.isArray(stored)
      ? stored.filter((value): value is string => typeof value === "string")
      : [];
    window.localStorage.setItem(
      PURCHASE_STORAGE_KEY,
      JSON.stringify(
        [
          ...transactionIds.filter((value) => value !== transactionId),
          transactionId,
        ].slice(-50),
      ),
    );
  } catch {
    // Analytics must never interrupt checkout when browser storage is unavailable.
  }
}

function isValidPurchaseSnapshot(
  value: unknown,
): value is PurchaseAnalyticsSnapshot {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.orderNumber === "string" &&
    record.orderNumber.trim().length > 0 &&
    typeof record.value === "number" &&
    Number.isFinite(record.value) &&
    record.value >= 0 &&
    record.currency === ANALYTICS_CURRENCY &&
    typeof record.shipping === "number" &&
    Number.isFinite(record.shipping) &&
    record.shipping >= 0 &&
    Array.isArray(record.items) &&
    typeof record.timestamp === "number" &&
    Number.isFinite(record.timestamp) &&
    record.timestamp > 0
  );
}

function readPendingPurchaseMap(
  now = Date.now(),
): Record<string, PurchaseAnalyticsSnapshot> {
  if (typeof window === "undefined") return {};
  try {
    const raw: unknown = JSON.parse(
      window.localStorage.getItem(PENDING_PURCHASE_STORAGE_KEY) ?? "{}",
    );
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    const validEntries = Object.entries(raw as Record<string, unknown>)
      .filter(([, entry]) => {
        if (!isValidPurchaseSnapshot(entry)) return false;
        const age = now - entry.timestamp;
        return age >= -5 * 60_000 && age <= PENDING_PURCHASE_MAX_AGE_MS;
      })
      .map(([key, entry]) => [key, entry as PurchaseAnalyticsSnapshot] as const)
      .slice(-PENDING_PURCHASE_LIMIT);
    return Object.fromEntries(validEntries);
  } catch {
    return {};
  }
}

function writePendingPurchaseMap(
  map: Record<string, PurchaseAnalyticsSnapshot>,
): void {
  if (typeof window === "undefined") return;
  try {
    const entries = Object.entries(map).slice(-PENDING_PURCHASE_LIMIT);
    if (entries.length === 0) {
      window.localStorage.removeItem(PENDING_PURCHASE_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(
      PENDING_PURCHASE_STORAGE_KEY,
      JSON.stringify(Object.fromEntries(entries)),
    );
  } catch {
    // Analytics storage failures must never interrupt checkout or payment handoff.
  }
}

/** Builds a PII-free purchase analytics snapshot from an OrderResponse. */
export function orderToPurchaseSnapshot(
  order: OrderResponse,
  timestamp = Date.now(),
): PurchaseAnalyticsSnapshot {
  return {
    orderNumber: order.orderNumber,
    value: validPrice(order.pricing.grandTotal),
    currency: order.pricing.currency,
    shipping: validPrice(order.pricing.shippingFee),
    items: order.items.map(orderItemToAnalyticsItem),
    timestamp,
  };
}

export function savePendingPurchase(
  order: OrderResponse,
  timestamp = Date.now(),
): void {
  if (typeof window === "undefined" || !order.orderNumber) return;
  const map = readPendingPurchaseMap(timestamp);
  delete map[order.orderNumber];
  map[order.orderNumber] = orderToPurchaseSnapshot(order, timestamp);
  writePendingPurchaseMap(map);
}

export function readPendingPurchase(
  orderNumber: string,
  now = Date.now(),
): PurchaseAnalyticsSnapshot | null {
  if (!orderNumber) return null;
  const map = readPendingPurchaseMap(now);
  return map[orderNumber] ?? null;
}

export function clearPendingPurchase(
  orderNumber: string,
  now = Date.now(),
): void {
  if (typeof window === "undefined" || !orderNumber) return;
  const map = readPendingPurchaseMap(now);
  delete map[orderNumber];
  writePendingPurchaseMap(map);
}

export function trackPurchaseSnapshot(
  snapshot: PurchaseAnalyticsSnapshot,
): boolean {
  if (
    typeof window === "undefined" ||
    !snapshot.orderNumber ||
    hasTrackedPurchase(snapshot.orderNumber)
  ) {
    return false;
  }

  // Reserve synchronously against re-entrant calls, but persist the marker
  // only after the data-layer push succeeds. This is queueing, not delivery.
  trackedPurchases.add(snapshot.orderNumber);
  try {
    trackEcommerceEvent("purchase", {
      event_id: getPurchaseEventId(snapshot.orderNumber),
      transaction_id: snapshot.orderNumber,
      value: validPrice(snapshot.value),
      currency: snapshot.currency,
      shipping: validPrice(snapshot.shipping),
      items: snapshot.items,
    });
  } catch {
    trackedPurchases.delete(snapshot.orderNumber);
    return false;
  }
  rememberPurchase(snapshot.orderNumber);
  return true;
}

export function trackPendingPurchase(
  orderNumber: string,
  now = Date.now(),
): boolean {
  if (typeof window === "undefined" || !orderNumber) return false;
  const snapshot = readPendingPurchase(orderNumber, now);
  if (!snapshot) return false;
  const queued = trackPurchaseSnapshot(snapshot);
  if (queued || hasTrackedPurchase(orderNumber))
    clearPendingPurchase(orderNumber, now);
  return queued;
}

export function trackPurchase(order: OrderResponse): void {
  if (typeof window === "undefined") return;
  trackPurchaseSnapshot(orderToPurchaseSnapshot(order));
}

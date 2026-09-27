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
const trackedPurchases = new Set<string>();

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

export function trackPurchase(order: OrderResponse): void {
  if (typeof window === "undefined" || hasTrackedPurchase(order.orderNumber))
    return;

  // Mark first so an immediate idempotent retry cannot emit a second conversion.
  rememberPurchase(order.orderNumber);
  trackEcommerceEvent("purchase", {
    transaction_id: order.orderNumber,
    value: order.pricing.grandTotal,
    currency: order.pricing.currency,
    shipping: order.pricing.shippingFee,
    items: order.items.map(orderItemToAnalyticsItem),
  });
}

import type { DiscountQuote, OrderItemRequest } from "@/types";

export const CHECKOUT_DISCOUNT_KEY = "hhk.checkout.discount.v1";
export interface CheckoutDiscountSession {
  sessionId: string;
  code: string;
  signature: string;
  quote: DiscountQuote | null;
}

// Customization/upload URL changes do not change merchandise pricing or reroll UPTO.
export function discountCartSignature(
  items: Pick<OrderItemRequest, "variantSku" | "quantity">[],
): string {
  return JSON.stringify(
    items
      .map(({ variantSku, quantity }) => [variantSku, quantity])
      .sort((a, b) => {
        const left = JSON.stringify(a),
          right = JSON.stringify(b);
        return left < right ? -1 : left > right ? 1 : 0;
      }),
  );
}

export function readCheckoutDiscount(): CheckoutDiscountSession | null {
  try {
    const raw = sessionStorage.getItem(CHECKOUT_DISCOUNT_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as CheckoutDiscountSession;
    if (
      !value ||
      typeof value.sessionId !== "string" ||
      typeof value.code !== "string" ||
      typeof value.signature !== "string"
    )
      return null;
    if (value.quote) {
      const { pricing, appliedDiscount, discountQuote } = value.quote;
      if (
        !pricing ||
        !appliedDiscount ||
        appliedDiscount.title !== value.code ||
        typeof discountQuote !== "string" ||
        pricing.currency !== "INR" ||
        ![
          pricing.subtotal,
          pricing.shippingFee,
          pricing.discount,
          pricing.grandTotal,
        ].every((amount) => Number.isSafeInteger(amount) && amount >= 0) ||
        pricing.grandTotal !==
          pricing.subtotal + pricing.shippingFee - pricing.discount
      )
        return null;
    }
    return value;
  } catch {
    return null;
  }
}

export function writeCheckoutDiscount(session: CheckoutDiscountSession): void {
  try {
    sessionStorage.setItem(CHECKOUT_DISCOUNT_KEY, JSON.stringify(session));
  } catch {
    throw new Error(
      "Your discount could not be saved. Enable browser storage and apply the code again.",
    );
  }
}

export function clearCheckoutDiscount(): void {
  try {
    sessionStorage.removeItem(CHECKOUT_DISCOUNT_KEY);
  } catch {
    /* Already-created orders remain successful. */
  }
}

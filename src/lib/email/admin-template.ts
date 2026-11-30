
import "server-only";

import type { HistoricalPaymentMethod, OrderResponse } from "@/types";
import type { NormalizedCustomer } from "@/lib/email/customer-template";

export const ADMIN_EMAIL_SUBJECT = "New Order Received - Harsh Hasthkala";

const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

function paymentMethodLabel(method: HistoricalPaymentMethod): string {
  switch (method) {
    case "cod":
      return "Cash on Delivery";
    case "partial_cod":
      return "Partial COD";
    case "upi":
      return "UPI";
    case "phonepe":
      return "UPI Payment";
    default:
      return "Unknown";
  }
}

export function createAdminEmailText(
  order: OrderResponse,
  customer: NormalizedCustomer
): string {
  const items = order.items
    .map(
      (item, index) =>
        `${index + 1}. ${item.variantSnapshot.name}
   SKU: ${item.variantSnapshot.sku}
   Quantity: ${item.quantity}
   Unit Price: ${money.format(item.variantSnapshot.price)}
   Subtotal: ${money.format(item.subtotal)}`
    )
    .join("\n\n");

  return `
NEW ORDER RECEIVED
==============================

ORDER DETAILS
Order Number: ${order.orderNumber}

CUSTOMER DETAILS
Name: ${customer.name}
Email: ${customer.email ?? "Not provided"}
Phone: ${customer.phone}

ORDERED PRODUCTS
${items}

PAYMENT DETAILS
Payment Method: ${paymentMethodLabel(order.payment.method)}
Payment Status: ${order.payment.status ?? "Unknown"}

PRICE BREAKDOWN
Subtotal: ${money.format(order.pricing.subtotal)}
Shipping: ${money.format(order.pricing.shippingFee)}
Discount: ${money.format(order.pricing.discount)}

GRAND TOTAL: ${money.format(order.pricing.grandTotal)}

==============================
Please review and process this order.

Harsh Hasthkala
`.trim();
}

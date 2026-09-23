import type { PaymentStatus } from "./payment";

export type PaymentMethod = "cod" | "partial_cod" | "upi";
export type HistoricalPaymentMethod = PaymentMethod | "phonepe";
export type OrderStatus =
  | "pending"
  | "confirmed"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "failed"
  | "returned"
  | "refunded";

export interface OrderAddress {
  fullName: string;
  phone: string;
  email?: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  landmark?: string;
}

export interface OrderCustomer {
  name: string;
  phone: string;
  email?: string;
}
export interface OrderItemRequest {
  variantSku: string;
  quantity: number;
  customization?: { text?: string; image?: string; spotifyLink?: string };
}
export interface OrderCreateRequest {
  customer: OrderCustomer;
  shipping: OrderAddress;
  billing?: OrderAddress;
  items: OrderItemRequest[];
  paymentMethod: PaymentMethod;
  discountCode?: string;
  discountQuote?: string;
}
export interface AppliedDiscount {
  discountId: string;
  title: string;
  discountMode: "FLAT" | "UPTO";
  discountType: "AMOUNT" | "PERCENTAGE";
  value: number;
}
export interface DiscountValidationRequest {
  discountCode: string;
  checkoutSessionId: string;
  items: Pick<OrderItemRequest, "variantSku" | "quantity">[];
}
export interface DiscountQuote {
  pricing: OrderPricing;
  appliedDiscount: AppliedDiscount;
  discountQuote: string;
}
export interface OrderPricing {
  /** All amounts are integer INR rupees, not paise. */
  currency: "INR";
  subtotal: number;
  discount: number;
  shippingFee: number;
  grandTotal: number;
}
export interface OrderPayment {
  method: HistoricalPaymentMethod;
  status: PaymentStatus;
  /** Backend-calculated online amount in integer INR rupees. */
  onlineAmount: number;
  /** Backend-calculated amount collected on delivery in integer INR rupees. */
  codAmount: number;
}
export interface OrderResponse {
  orderNumber: string;
  status: OrderStatus;
  customer?: {
    customerName?: string;
    guestEmail?: string;
    guestPhone?: string;
  };
  pricing: OrderPricing;
  appliedDiscount?: AppliedDiscount;
  shipping: OrderAddress;
  billing: OrderAddress;
  payment: OrderPayment;
  timeline: Array<{ status: OrderStatus; timestamp: string }>;
  items: Array<{
    variantSnapshot: {
      sku: string;
      name: string;
      price: number;
      attributes: Record<string, string>;
      imageUrl?: string;
    };
    quantity: number;
    subtotal: number;
    customization?: OrderItemRequest["customization"];
  }>;
  createdAt: string;
  updatedAt: string;
}
export interface OrderCreateResponse {
  order: OrderResponse;
  accessToken: string;
}

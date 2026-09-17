export type PaymentMethod = "cod" | "partial_cod" | "upi";
export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";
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
  productId: string;
  variantId?: string;
  quantity: number;
  customization?: { text?: string; images?: string[]; spotifyLink?: string };
}
export interface OrderCreateRequest {
  customer: OrderCustomer;
  shipping: OrderAddress;
  billing?: OrderAddress;
  items: OrderItemRequest[];
  paymentMethod: PaymentMethod;
}
export interface OrderPricing {
  currency: "INR";
  subtotal: number;
  discount: number;
  shippingFee: number;
  grandTotal: number;
}
export interface OrderPayment {
  method: PaymentMethod;
  status: PaymentStatus;
}
export interface OrderResponse {
  orderNumber: string;
  status: OrderStatus;
  pricing: OrderPricing;
  shipping: OrderAddress;
  billing: OrderAddress;
  payment: OrderPayment;
  timeline: Array<{ status: OrderStatus; timestamp: string }>;
  items: Array<{
    productId: string;
    variantId?: string;
    name: string;
    slug?: string;
    imageUrl?: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
    attributes?: Record<string, string>;
    customization?: OrderItemRequest["customization"];
  }>;
  createdAt: string;
  updatedAt: string;
}
export interface OrderCreateResponse {
  order: OrderResponse;
  accessToken: string;
}

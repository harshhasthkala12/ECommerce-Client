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
  customerId?: string;
}
export interface OrderItemRequest {
  productId: string;
  variantId?: string;
  variantSku?: string;
  quantity: number;
  customization?: { message: string; spotifyLink: string; image: string | null };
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
  tax: number;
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
  items: Array<{
    productId: string;
    variantId?: string;
    sku?: string;
    name: string;
    imageUrl?: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
  }>;
  createdAt: string;
  updatedAt: string;
}
export interface OrderCreateResponse {
  order: OrderResponse;
  accessToken: string;
}

import { api, type ApiResponse } from "@/services/api";

export interface CustomerOrderItem {
  imageUrl?: string;
  name?: string;
  quantity: number;
  unitPrice?: number;
  subtotal: number;
  variantSnapshot?: {
    imageUrl?: string;
    name: string;
    price: number;
  };
}

export interface CustomerOrderAddress {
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

export interface CustomerOrder {
  orderNumber: string;
  status: string;
  items: CustomerOrderItem[];
  pricing: {
    subtotal: number;
    discount: number;
    shippingFee: number;
    grandTotal: number;
  };
  shipping: CustomerOrderAddress;
  billing: CustomerOrderAddress;
  payment: {
    method: string;
    status: string;
  };
  timeline: Array<{
    status: string;
    timestamp: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export async function getMyOrders(): Promise<CustomerOrder[]> {
  const { data } = await api.get<ApiResponse<CustomerOrder[]>>(
    "/customers/me/orders",
  );
  return data.data;
}

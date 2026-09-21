import { apiClient, ENDPOINTS, type ApiResponse } from "@/services/api";
import type {
  OrderCreateRequest,
  OrderCreateResponse,
  DiscountValidationRequest,
  DiscountQuote,
} from "@/types";
import { orderAccessTokenStorage } from "./order-access-token.storage";

export const orderService = {
  async validateDiscount(
    payload: DiscountValidationRequest,
  ): Promise<DiscountQuote> {
    const response = await apiClient.post<ApiResponse<DiscountQuote>>(
      `${ENDPOINTS.ORDERS}/validate-discount`,
      payload,
    );
    return response.data.data;
  },
  async createOrder(
    payload: OrderCreateRequest,
    idempotencyKey: string,
  ): Promise<OrderCreateResponse> {
    const accessToken = orderAccessTokenStorage.get();
    const response = await apiClient.post<ApiResponse<OrderCreateResponse>>(
      ENDPOINTS.ORDERS,
      payload,
      {
        headers: {
          "Idempotency-Key": idempotencyKey,
          ...(accessToken ? { "X-Order-Access-Token": accessToken } : {}),
        },
      },
    );
    return response.data.data;
  },
};

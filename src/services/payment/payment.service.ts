import {
  apiClient,
  ApiError,
  ENDPOINTS,
  type ApiResponse,
  type RequestOptions,
} from "@/services/api";
import { orderAccessTokenStorage } from "@/services/order/order-access-token.storage";
import type { InitiatePaymentResponse, PaymentStatusResponse } from "@/types";

function requireOrderAccessToken(): string {
  const token = orderAccessTokenStorage.get();
  if (!token) {
    throw new ApiError({
      message: "A valid order access token is required to manage payment.",
      status: 401,
    });
  }
  return token;
}

const authorizedOptions = (options?: RequestOptions) => ({
  headers: { "X-Order-Access-Token": requireOrderAccessToken() },
  ...(options?.signal ? { signal: options.signal } : {}),
});

export async function initiatePhonePePayment(
  orderNumber: string,
  options?: RequestOptions,
): Promise<InitiatePaymentResponse> {
  const response = await apiClient.post<ApiResponse<InitiatePaymentResponse>>(
    ENDPOINTS.PHONEPE_INITIATE,
    { orderNumber },
    authorizedOptions(options),
  );
  return response.data.data;
}

export async function getPhonePePaymentStatus(
  orderNumber: string,
  options?: RequestOptions,
): Promise<PaymentStatusResponse> {
  const response = await apiClient.get<ApiResponse<PaymentStatusResponse>>(
    ENDPOINTS.PHONEPE_STATUS(orderNumber),
    authorizedOptions(options),
  );
  return response.data.data;
}

export const paymentService = {
  initiatePhonePePayment,
  getPhonePePaymentStatus,
};

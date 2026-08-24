import { apiClient, ENDPOINTS, type ApiResponse } from "@/services/api";

export interface CustomerProfile {
  fullName: string;
  phoneNumber: string;
}

export const customerService = {
  getMe(options: { signal?: AbortSignal } = {}) {
    return apiClient
      .get<ApiResponse<CustomerProfile>>(ENDPOINTS.CUSTOMERS_ME, {
        signal: options.signal,
      })
      .then(({ data }) => data.data);
  },
};

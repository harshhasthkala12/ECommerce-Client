import {
  apiClient,
  ENDPOINTS,
  ApiError,
  type ApiResponse,
} from "@/services/api";
import type { Product } from "@/types";

interface WishlistResponse {
  products: Product[];
}

const products = ({ data }: { data: ApiResponse<WishlistResponse> }) => {
  if (!Array.isArray(data.data?.products)) {
    throw new Error("The server returned an invalid wishlist response.");
  }
  return data.data.products;
};

export const wishlistService = {
  get() {
    return apiClient
      .get<ApiResponse<WishlistResponse>>(ENDPOINTS.WISHLIST)
      .then(products);
  },
  async add(productId: string) {
    if (!/^[a-f\d]{24}$/i.test(productId)) {
      throw new Error(
        "This product has no valid MongoDB ID and cannot be saved.",
      );
    }
    try {
      return products(
        await apiClient.post<ApiResponse<WishlistResponse>>(
          ENDPOINTS.WISHLIST_PRODUCT(productId),
        ),
      );
    } catch (error) {
      // Already liked: fetch authoritative state, never toggle it off or fake success.
      if (error instanceof ApiError && error.status === 409)
        return wishlistService.get();
      throw error;
    }
  },
  remove(productId: string) {
    if (!/^[a-f\d]{24}$/i.test(productId)) {
      throw new Error(
        "This product has no valid MongoDB ID and cannot be removed.",
      );
    }
    return apiClient
      .delete<ApiResponse<WishlistResponse>>(
        ENDPOINTS.WISHLIST_PRODUCT(productId),
      )
      .then(products);
  },
};

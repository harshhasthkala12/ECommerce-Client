import { apiClient, ENDPOINTS, type ApiResponse, type RequestOptions } from "@/services/api";
import type { PaginatedResponse, Product } from "@/types";

export type ProductSort = "newest" | "price_asc" | "price_desc" | "rating";
export interface ProductListParams {
  page?: number; limit?: number; category?: string; search?: string; sort?: ProductSort;
  minPrice?: number; maxPrice?: number; rating?: number; available?: boolean;
  [key: string]: string | number | boolean | undefined;
}
export interface ProductLimitParams { limit?: number; [key: string]: number | undefined }

export const productService = {
  getProducts(params?: ProductListParams, options: RequestOptions = {}) {
    return apiClient.get<ApiResponse<PaginatedResponse<Product>>>(ENDPOINTS.PRODUCTS, { params, signal: options.signal });
  },
  getProductBySlug(slug: string, options: RequestOptions = {}) {
    return apiClient.get<ApiResponse<Product>>(ENDPOINTS.PRODUCT_BY_SLUG(slug), { signal: options.signal });
  },
  getFeaturedProducts(params?: ProductLimitParams, options: RequestOptions = {}) {
    return apiClient.get<ApiResponse<PaginatedResponse<Product>>>(ENDPOINTS.FEATURED_PRODUCTS, { params, signal: options.signal });
  },
  getNewArrivals(params?: ProductLimitParams, options: RequestOptions = {}) {
    return apiClient.get<ApiResponse<PaginatedResponse<Product>>>(ENDPOINTS.NEW_ARRIVALS, { params, signal: options.signal });
  },
  getRelatedProducts(productId: string, params?: ProductLimitParams, options: RequestOptions = {}) {
    return apiClient.get<ApiResponse<Product[]>>(ENDPOINTS.RELATED_PRODUCTS(productId), { params, signal: options.signal });
  },
};

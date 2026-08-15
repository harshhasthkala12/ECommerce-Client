import {
  apiClient,
  ENDPOINTS,
  type ApiResponse,
  type RequestOptions,
} from "@/services/api";
import type { BackendProduct, Product } from "@/types";
import type { PaginatedResponse, PaginationMeta } from "@/types";

export type ProductSort = "newest" | "price_asc" | "price_desc" | "rating";

export interface ProductListParams {
  page?: number;
  limit?: number;
  category?: string;
  search?: string;
  sort?: ProductSort;
  minPrice?: number;
  maxPrice?: number;
  rating?: number;
  available?: boolean;
  [key: string]: string | number | boolean | undefined;
}

export interface ProductLimitParams {
  limit?: number;
  [key: string]: number | undefined;
}

export function normalizeProduct(product: BackendProduct): Product {
  const { _id, ...fields } = product;
  let id = "";

  if (_id != null) {
    try {
      const serializedId = String(_id);
      if (serializedId !== "[object Object]") id = serializedId;
    } catch {
      // An invalid identifier remains empty so consumers can reject the product.
    }
  }

  return {
    ...fields,
    id,
    variants: fields.variants.map(({ _id: variantId, ...variant }) => ({
      ...variant,
      id: variantId == null ? "" : String(variantId),
    })),
  };
}

function getCollection<TMeta>(
  url: string,
  params: ProductListParams | ProductLimitParams | undefined,
  options: RequestOptions,
): Promise<ApiResponse<Product[], TMeta>> {
  return apiClient
    .get<ApiResponse<BackendProduct[], TMeta>>(url, {
      params,
      signal: options.signal,
    })
    .then(({ data }) => ({
      ...data,
      data: data.data.map(normalizeProduct),
    }));
}

export const productService = {
  getProducts(params?: ProductListParams, options: RequestOptions = {}) {
    return apiClient
      .get<ApiResponse<PaginatedResponse<BackendProduct>>>(ENDPOINTS.PRODUCTS, {
        params,
        signal: options.signal,
      })
      .then(({ data }): ApiResponse<Product[], PaginationMeta> => ({
        ...data,
        data: data.data.items.map(normalizeProduct),
        meta: data.data.meta,
      }));
  },

  getProductBySlug(slug: string, options: RequestOptions = {}) {
    return apiClient
      .get<ApiResponse<BackendProduct>>(ENDPOINTS.PRODUCT_BY_SLUG(slug), {
        signal: options.signal,
      })
      .then(({ data }) => ({ ...data, data: normalizeProduct(data.data) }));
  },

  getFeaturedProducts<TMeta = unknown>(
    params?: ProductLimitParams,
    options: RequestOptions = {},
  ) {
    return getCollection<TMeta>(ENDPOINTS.FEATURED_PRODUCTS, params, options);
  },

  getNewArrivals<TMeta = unknown>(
    params?: ProductLimitParams,
    options: RequestOptions = {},
  ) {
    return getCollection<TMeta>(ENDPOINTS.NEW_ARRIVALS, params, options);
  },

  getRelatedProducts<TMeta = unknown>(
    productId: string,
    params?: ProductLimitParams,
    options: RequestOptions = {},
  ) {
    return getCollection<TMeta>(
      ENDPOINTS.RELATED_PRODUCTS(productId),
      params,
      options,
    );
  },
};

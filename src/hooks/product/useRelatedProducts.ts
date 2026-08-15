"use client";

import { useQuery, type UseQueryOptions } from "@tanstack/react-query";

import { productService, type ProductLimitParams } from "@/services/product";
import { products } from "@/lib/queryKeys";
import type { ApiResponse } from "@/services/api";
import type { Product } from "@/types";

type RelatedProductsResponse = ApiResponse<Product[]>;
type RelatedProductsQueryOptions = Omit<
  UseQueryOptions<RelatedProductsResponse>,
  "queryKey" | "queryFn"
>;

export function useRelatedProducts(
  productId: string,
  params: ProductLimitParams = {},
  options: RelatedProductsQueryOptions = {},
) {
  return useQuery({
    ...options,
    queryKey: products.related(productId, params),
    queryFn: ({ signal }) =>
      productService.getRelatedProducts(productId, params, { signal }),
    enabled: Boolean(productId) && (options.enabled ?? true),
  });
}

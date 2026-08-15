"use client";

import { useQuery, type UseQueryOptions } from "@tanstack/react-query";

import { productService, type ProductListParams } from "@/services/product";
import { products } from "@/lib/queryKeys";
import type { ApiResponse } from "@/services/api";
import type { PaginationMeta, Product } from "@/types";

type ProductsResponse = ApiResponse<Product[], PaginationMeta>;
type ProductsQueryOptions = Omit<
  UseQueryOptions<ProductsResponse>,
  "queryKey" | "queryFn"
>;

export function useProducts(
  params: ProductListParams = {},
  options: ProductsQueryOptions = {},
) {
  return useQuery({
    ...options,
    queryKey: products.list(params),
    queryFn: ({ signal }) =>
      productService.getProducts(params, { signal }),
  });
}

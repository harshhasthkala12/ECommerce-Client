"use client";

import { useQuery, type UseQueryOptions } from "@tanstack/react-query";

import { productService, type ProductListParams } from "@/services/product";
import { products } from "@/lib/queryKeys";
type ProductsResponse = Awaited<ReturnType<typeof productService.getProducts>>;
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

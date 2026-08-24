"use client";

import { useQuery, type UseQueryOptions } from "@tanstack/react-query";

import { productService, type ProductLimitParams } from "@/services/product";
import { products } from "@/lib/queryKeys";
type FeaturedProductsResponse = Awaited<ReturnType<typeof productService.getFeaturedProducts>>;
type FeaturedProductsQueryOptions = Omit<
  UseQueryOptions<FeaturedProductsResponse>,
  "queryKey" | "queryFn"
>;

export function useFeaturedProducts(
  params: ProductLimitParams = {},
  options: FeaturedProductsQueryOptions = {},
) {
  return useQuery({
    ...options,
    queryKey: products.featured(params),
    queryFn: ({ signal }) =>
      productService.getFeaturedProducts(params, { signal }),
  });
}

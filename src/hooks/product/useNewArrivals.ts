"use client";

import { useQuery, type UseQueryOptions } from "@tanstack/react-query";

import { productService, type ProductLimitParams } from "@/services/product";
import { products } from "@/lib/queryKeys";
import type { ApiResponse } from "@/services/api";
import type { Product } from "@/types";

type NewArrivalsResponse = ApiResponse<Product[]>;
type NewArrivalsQueryOptions = Omit<
  UseQueryOptions<NewArrivalsResponse>,
  "queryKey" | "queryFn"
>;

export function useNewArrivals(
  params: ProductLimitParams = {},
  options: NewArrivalsQueryOptions = {},
) {
  return useQuery({
    ...options,
    queryKey: products.newArrivals(params),
    queryFn: ({ signal }) =>
      productService.getNewArrivals(params, { signal }),
  });
}

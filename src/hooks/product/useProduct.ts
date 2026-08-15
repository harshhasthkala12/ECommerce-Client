"use client";

import { useQuery, type UseQueryOptions } from "@tanstack/react-query";

import { productService } from "@/services/product";
import { products } from "@/lib/queryKeys";
import type { ApiResponse } from "@/services/api";
import type { Product } from "@/types";

type ProductResponse = ApiResponse<Product>;
type ProductQueryOptions = Omit<
  UseQueryOptions<ProductResponse>,
  "queryKey" | "queryFn"
>;

export function useProduct(slug: string, options: ProductQueryOptions = {}) {
  return useQuery({
    ...options,
    queryKey: products.detail(slug),
    queryFn: ({ signal }) =>
      productService.getProductBySlug(slug, { signal }),
    enabled: Boolean(slug) && (options.enabled ?? true),
  });
}

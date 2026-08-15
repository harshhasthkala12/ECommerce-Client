"use client";

import { useQuery, type UseQueryOptions } from "@tanstack/react-query";

import type { ApiResponse } from "@/services/api";
import {
  categoryService,
  type CategoryProductParams,
} from "@/services/category";
import { categories } from "@/lib/queryKeys";
import type { PaginationMeta, Product } from "@/types";

type CategoryProductsResponse = ApiResponse<Product[], PaginationMeta>;
type CategoryProductsQueryOptions = Omit<
  UseQueryOptions<CategoryProductsResponse>,
  "queryKey" | "queryFn"
>;

export function useCategoryProducts(
  slug: string,
  params: CategoryProductParams = {},
  options: CategoryProductsQueryOptions = {},
) {
  return useQuery({
    ...options,
    queryKey: categories.products(slug, params),
    queryFn: ({ signal }) =>
      categoryService.getCategoryProducts(
        slug,
        params,
        { signal },
      ),
    enabled: Boolean(slug) && (options.enabled ?? true),
  });
}

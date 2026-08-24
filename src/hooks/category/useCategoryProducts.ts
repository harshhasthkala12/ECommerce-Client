"use client";

import { useQuery, type UseQueryOptions } from "@tanstack/react-query";

import {
  categoryService,
  type CategoryProductParams,
} from "@/services/category";
import { categories } from "@/lib/queryKeys";
type CategoryProductsResponse = Awaited<ReturnType<typeof categoryService.getCategoryProducts>>;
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

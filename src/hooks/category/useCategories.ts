"use client";

import { useQuery, type UseQueryOptions } from "@tanstack/react-query";

import type { ApiResponse } from "@/services/api";
import { categoryService, type CategoryListParams } from "@/services/category";
import { categories } from "@/lib/queryKeys";
import type { Category } from "@/types";

type CategoriesResponse = ApiResponse<Category[]>;
type CategoriesQueryOptions = Omit<
  UseQueryOptions<CategoriesResponse>,
  "queryKey" | "queryFn"
>;

export function useCategories(
  params: CategoryListParams = {},
  options: CategoriesQueryOptions = {},
) {
  return useQuery({
    ...options,
    queryKey: categories.list(params),
    queryFn: ({ signal }) => categoryService.getCategories(params, { signal }),
  });
}

"use client";

import { useQuery, type UseQueryOptions } from "@tanstack/react-query";

import type { ApiResponse } from "@/services/api";
import { categoryService } from "@/services/category";
import { categories } from "@/lib/queryKeys";
import type { Category } from "@/types";

type CategoriesResponse = ApiResponse<Category[]>;
type CategoriesQueryOptions = Omit<
  UseQueryOptions<CategoriesResponse>,
  "queryKey" | "queryFn"
>;

export function useCategories(options: CategoriesQueryOptions = {}) {
  return useQuery({
    ...options,
    queryKey: categories.all(),
    queryFn: ({ signal }) =>
      categoryService.getCategories({ signal }),
  });
}

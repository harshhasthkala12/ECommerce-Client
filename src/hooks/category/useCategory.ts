"use client";

import { useQuery, type UseQueryOptions } from "@tanstack/react-query";

import type { ApiResponse } from "@/services/api";
import { categoryService } from "@/services/category";
import { categories } from "@/lib/queryKeys";
import type { Category } from "@/types";

type CategoryResponse = ApiResponse<Category>;
type CategoryQueryOptions = Omit<
  UseQueryOptions<CategoryResponse>,
  "queryKey" | "queryFn"
>;

export function useCategory(slug: string, options: CategoryQueryOptions = {}) {
  return useQuery({
    ...options,
    queryKey: categories.detail(slug),
    queryFn: ({ signal }) =>
      categoryService.getCategoryBySlug(slug, { signal }),
    enabled: Boolean(slug) && (options.enabled ?? true),
  });
}

"use client";

import { useQuery, type UseQueryOptions } from "@tanstack/react-query";

import type { ApiResponse } from "@/services/api";
import { categoryService } from "@/services/category";
import { categories } from "@/lib/queryKeys";
import type { Category } from "@/types";

type CategoryChildrenResponse = ApiResponse<Category[]>;
type CategoryChildrenQueryOptions = Omit<
  UseQueryOptions<CategoryChildrenResponse>,
  "queryKey" | "queryFn"
>;

export function useCategoryChildren(
  slug: string,
  options: CategoryChildrenQueryOptions = {},
) {
  return useQuery({
    ...options,
    queryKey: categories.children(slug),
    queryFn: ({ signal }) =>
      categoryService.getCategoryChildren(slug, { signal }),
    enabled: Boolean(slug) && (options.enabled ?? true),
  });
}

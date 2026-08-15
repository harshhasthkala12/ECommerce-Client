"use client";

import { useQuery, type UseQueryOptions } from "@tanstack/react-query";

import type { ApiResponse } from "@/services/api";
import { categoryService } from "@/services/category";
import { categories } from "@/lib/queryKeys";
import type { CategoryTreeNode } from "@/types";

type CategoryTreeResponse = ApiResponse<CategoryTreeNode[]>;
type CategoryTreeQueryOptions = Omit<
  UseQueryOptions<CategoryTreeResponse>,
  "queryKey" | "queryFn"
>;

export function useCategoryTree(options: CategoryTreeQueryOptions = {}) {
  return useQuery({
    ...options,
    queryKey: categories.tree(),
    queryFn: ({ signal }) =>
      categoryService.getCategoryTree({ signal }),
  });
}

import {
  apiClient,
  ENDPOINTS,
  type ApiResponse,
  type RequestOptions,
} from "@/services/api";
import { normalizeProduct } from "@/services/product";
import type {
  BackendCategory,
  BackendCategoryTreeNode,
  BackendProduct,
  Category,
  CategoryTreeNode,
  Product,
  PaginatedResponse,
  PaginationMeta,
} from "@/types";

function serializeIdentifier(value: unknown): string {
  if (value == null) return "";
  try {
    const id = String(value);
    return id === "[object Object]" ? "" : id;
  } catch {
    return "";
  }
}

function normalizeCategory(category: BackendCategory): Category {
  const { _id, parent, ancestors, ...fields } = category;
  return {
    ...fields,
    id: serializeIdentifier(_id),
    parentId: parent == null ? null : serializeIdentifier(parent),
    ancestorIds: ancestors.map(serializeIdentifier).filter(Boolean),
  };
}

function normalizeCategoryTree(
  category: BackendCategoryTreeNode,
): CategoryTreeNode {
  const { children, ...fields } = category;
  return {
    ...normalizeCategory(fields),
    children: children.map(normalizeCategoryTree),
  };
}

export interface CategoryProductParams {
  page?: number;
  limit?: number;
  search?: string;
  sort?: "newest" | "price_asc" | "price_desc" | "rating";
  minPrice?: number;
  maxPrice?: number;
  rating?: number;
  available?: boolean;
}

export const categoryService = {
  getCategories(
    options: RequestOptions = {},
  ) {
    return apiClient
      .get<ApiResponse<BackendCategory[]>>(ENDPOINTS.CATEGORIES, {
        signal: options.signal,
      })
      .then(({ data }): ApiResponse<Category[]> => ({
        ...data,
        data: data.data.map(normalizeCategory),
      }));
  },

  getCategoryBySlug(
    slug: string,
    options: RequestOptions = {},
  ) {
    return apiClient
      .get<ApiResponse<BackendCategory>>(ENDPOINTS.CATEGORY_BY_SLUG(slug), {
        signal: options.signal,
      })
      .then(({ data }): ApiResponse<Category> => ({
        ...data,
        data: normalizeCategory(data.data),
      }));
  },

  getCategoryTree(options: RequestOptions = {}) {
    return apiClient
      .get<ApiResponse<BackendCategoryTreeNode[]>>(ENDPOINTS.CATEGORY_TREE, {
        signal: options.signal,
      })
      .then(({ data }): ApiResponse<CategoryTreeNode[]> => ({
        ...data,
        data: data.data.map(normalizeCategoryTree),
      }));
  },

  getCategoryChildren(
    slug: string,
    options: RequestOptions = {},
  ) {
    return apiClient
      .get<ApiResponse<BackendCategory[]>>(ENDPOINTS.CATEGORY_CHILDREN(slug), {
        signal: options.signal,
      })
      .then(({ data }): ApiResponse<Category[]> => ({
        ...data,
        data: data.data.map(normalizeCategory),
      }));
  },

  getCategoryProducts(
    slug: string,
    params: CategoryProductParams = {},
    options: RequestOptions = {},
  ) {
    return apiClient
      .get<ApiResponse<PaginatedResponse<BackendProduct>>>(
        ENDPOINTS.CATEGORY_PRODUCTS(slug),
        {
        params,
        signal: options.signal,
        },
      )
      .then(({ data }): ApiResponse<Product[], PaginationMeta> => ({
        ...data,
        data: data.data.items.map(normalizeProduct),
        meta: data.data.meta,
      }));
  },
};

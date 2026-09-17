import {
  apiClient,
  ENDPOINTS,
  type ApiResponse,
  type RequestOptions,
} from "@/services/api";
import type {
  BackendCategory,
  BackendCategoryTreeNode,
  Category,
  CategoryTreeNode,
  Product,
  PaginatedResponse,
} from "@/types";

function normalizeCategory(category: BackendCategory): Category {
  const { _id, parent, children, productCount, ...fields } = category;
  return {
    ...fields,
    id: _id,
    parent: parent ?? null,
    children: children ?? [],
    productCount: productCount ?? 0,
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

export interface CategoryListParams {
  level?: number;
}

export const categoryService = {
  getCategories(params: CategoryListParams = {}, options: RequestOptions = {}) {
    return apiClient
      .get<ApiResponse<BackendCategory[]>>(ENDPOINTS.CATEGORIES, {
        params,
        signal: options.signal,
      })
      .then(({ data }): ApiResponse<Category[]> => ({
        ...data,
        data: data.data.map(normalizeCategory),
      }));
  },

  getCategoryBySlug(slug: string, options: RequestOptions = {}) {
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

  getCategoryChildren(slug: string, options: RequestOptions = {}) {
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
    return apiClient.get<ApiResponse<PaginatedResponse<Product>>>(
      ENDPOINTS.CATEGORY_PRODUCTS(slug),
      {
        params,
        signal: options.signal,
      },
    );
  },
};

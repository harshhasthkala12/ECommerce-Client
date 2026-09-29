import {
  apiClient,
  ENDPOINTS,
  type ApiResponse,
  type RequestOptions,
} from "@/services/api";
import type {
  AddBlogCommentPayload,
  AddBlogCommentResponse,
  Blog,
  BlogLikeResponse,
  BlogListQuery,
  BlogListResponse,
} from "@/types";

export function getBlogs(
  params: BlogListQuery = {},
  options: RequestOptions = {},
) {
  return apiClient.get<ApiResponse<BlogListResponse>>(ENDPOINTS.BLOGS, {
    params,
    signal: options.signal,
  });
}

export function getBlogBySlug(slug: string, options: RequestOptions = {}) {
  return apiClient.get<ApiResponse<Blog>>(ENDPOINTS.BLOG_BY_SLUG(slug), {
    signal: options.signal,
  });
}

export function likeBlog(slug: string, options: RequestOptions = {}) {
  return apiClient.post<ApiResponse<BlogLikeResponse>>(
    ENDPOINTS.BLOG_LIKE(slug),
    undefined,
    { signal: options.signal },
  );
}

export function addBlogComment(
  slug: string,
  payload: AddBlogCommentPayload,
  options: RequestOptions = {},
) {
  return apiClient.post<ApiResponse<AddBlogCommentResponse>>(
    ENDPOINTS.BLOG_COMMENT(slug),
    payload,
    { signal: options.signal },
  );
}

export const blogService = {
  getBlogs,
  getBlogBySlug,
  likeBlog,
  addBlogComment,
};

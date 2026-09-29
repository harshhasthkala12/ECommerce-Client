import type { Pagination } from "./pagination";

export interface BlogImage {
  url: string;
  altText: string;
}

export interface BlogSEO {
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
}

export interface BlogComment {
  name: string;
  number: string;
  comment: string;
}

export interface PublicBlogComment {
  name: string;
  comment: string;
}

export interface BlogListItem {
  blogId: string;
  title: string;
  slug: string;
  excerpt: string;
  coverImage: BlogImage;
  author: string;
  tags: string[];
  likes: number;
  publishedAt?: string;
}

export interface Blog extends BlogListItem {
  content: string;
  comments: BlogComment[];
  seo: BlogSEO;
}

export interface BlogListQuery {
  page?: number;
  limit?: number;
}

export interface BlogListResponse {
  blogs: BlogListItem[];
  pagination: Pagination;
}

export interface AddBlogCommentPayload {
  name: string;
  number: string;
  comment: string;
}

export interface BlogLikeResponse {
  likes: number;
}

export interface AddBlogCommentResponse {
  commentCount: number;
}

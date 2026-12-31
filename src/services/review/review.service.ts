import { apiClient, ENDPOINTS, type ApiResponse } from "@/services/api";

export interface Review {
  _id: string;
  product_id: string;
  customer_name: string;
  rating: number;
  comment: string;
  images: string[];
  createdAt: string;
  updatedAt?: string;
  status?: "pending" | "approved" | "rejected";
}

export interface ReviewPage {
  reviews: Review[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export interface ReviewInput {
  rating: number;
  comment: string;
  images?: File[];
}

function formData(input: ReviewInput, productId?: string) {
  const body = new FormData();
  if (productId) body.set("product_id", productId);
  body.set("rating", String(input.rating));
  body.set("comment", input.comment.trim());
  input.images?.forEach((file) => body.append("images", file));
  return body;
}

export const reviewService = {
  async product(productId: string, page: number, signal?: AbortSignal) {
    const response = await apiClient.get<ApiResponse<ReviewPage>>(
      ENDPOINTS.PRODUCT_REVIEWS(productId),
      { params: { page, limit: 5 }, signal },
    );
    return response.data.data;
  },
  async mine(page: number, signal?: AbortSignal) {
    const response = await apiClient.get<ApiResponse<ReviewPage>>(
      ENDPOINTS.MY_REVIEWS,
      { params: { page, limit: 20 }, signal },
    );
    return response.data.data;
  },
  async create(productId: string, input: ReviewInput) {
    const response = await apiClient.post<ApiResponse<Review>>(
      ENDPOINTS.REVIEWS,
      formData(input, productId),
      { headers: { "Content-Type": undefined } },
    );
    return response.data.data;
  },
  async update(reviewId: string, input: ReviewInput) {
    const response = await apiClient.put<ApiResponse<Review>>(
      ENDPOINTS.REVIEW(reviewId),
      formData(input),
      { headers: { "Content-Type": undefined } },
    );
    return response.data.data;
  },
  async remove(reviewId: string) {
    await apiClient.delete(ENDPOINTS.REVIEW(reviewId));
  },
};

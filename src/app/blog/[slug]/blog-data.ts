import { cache } from "react";
import { getBlogBySlug } from "@/services/blog";

export const getBlog = cache(async (slug: string) => {
  const response = await getBlogBySlug(slug);
  return response.data.data;
});

import { cache } from "react";
import { productService } from "@/services/product";

export const getProduct = cache(async (slug: string) => {
  const response = await productService.getProductBySlug(slug);
  return response.data.data;
});

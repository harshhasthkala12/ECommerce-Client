import type { Metadata } from "next";
import {
  CategoryDetailPage,
  generateCategoryMetadata,
  type CategoryPageProps,
} from "@/components/category/CategoryDetailPage";

export async function generateMetadata({
  params,
}: CategoryPageProps): Promise<Metadata> {
  return generateCategoryMetadata(params, "products");
}

export default function ProductCategoryPage(props: CategoryPageProps) {
  return <CategoryDetailPage {...props} kind="products" />;
}

import type { Metadata } from "next";
import {
  CategoryDetailPage,
  generateCategoryMetadata,
  type CategoryPageProps,
} from "@/components/category/CategoryDetailPage";

export async function generateMetadata({
  params,
}: CategoryPageProps): Promise<Metadata> {
  return generateCategoryMetadata(params, "children");
}

export default function CategoryPage(props: CategoryPageProps) {
  return <CategoryDetailPage {...props} kind="children" />;
}

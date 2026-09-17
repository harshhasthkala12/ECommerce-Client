import type { Category, CategoryTreeNode } from "@/types";
import { CategoryCard } from "./CategoryCard";

export function CategoryGrid({
  categories,
  priorityCount = 0,
  className = "grid grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))] gap-x-5 gap-y-9 sm:gap-6 lg:gap-8",
}: {
  categories: readonly (Category | CategoryTreeNode)[];
  priorityCount?: number;
  className?: string;
}) {
  return (
    <div className={className}>
      {categories.map((category, index) => (
        <CategoryCard
          key={category.id}
          category={category}
          priority={index < priorityCount}
        />
      ))}
    </div>
  );
}

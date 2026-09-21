"use client";

import { navigationItems, type NavigationItem } from "@/config/navigation";
import { categoryHref } from "@/lib/category";
import { useCategories } from "./useCategories";

export function useCategoryNavigation(): readonly NavigationItem[] {
  const query = useCategories({ level: 0 });
  const roots = (query.data?.data ?? []).filter(
    (category) => category.level === 0,
  );

  return navigationItems.map((item) =>
    item.href === "/categories"
      ? {
          ...item,
          groups: roots.length
            ? [
                {
                  title: "Shop by collection",
                  links: roots.map((category) => ({
                    label: category.name,
                    href: categoryHref(category.slug, category.level),
                  })),
                },
              ]
            : undefined,
        }
      : item,
  );
}

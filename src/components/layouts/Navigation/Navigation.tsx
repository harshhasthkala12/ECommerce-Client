"use client";

import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { usePathname } from "next/navigation";
import { useCategoryNavigation } from "@/hooks/category";
import { MegaMenu } from "../MegaMenu/MegaMenu";

export function Navigation() {
  const pathname = usePathname();
  const navigationItems = useCategoryNavigation();
  return (
    <nav aria-label="Primary navigation" className="min-w-0">
      <ul className="flex items-center justify-center gap-4 xl:gap-6 2xl:gap-8">
        {navigationItems.map((item) => {
          const active =
            pathname === item.href ||
            pathname.startsWith(`${item.href}/`) ||
            (item.href === "/categories" && pathname.startsWith("/category/"));
          return (
            <li key={item.href} className="group/nav relative">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className="text-muted-foreground hover:text-foreground aria-[current=page]:text-foreground relative inline-flex h-11 items-center gap-1 text-[0.75rem] font-medium tracking-[0.025em] whitespace-nowrap transition-colors xl:text-[0.8125rem]"
              >
                {item.label}
                {item.groups?.length ? (
                  <ChevronDown
                    aria-hidden="true"
                    className="size-3 transition-transform duration-200 group-hover/nav:rotate-180"
                  />
                ) : null}
                <span className="bg-primary absolute inset-x-0 bottom-0 h-px origin-center scale-x-0 transition-transform duration-200 group-hover/nav:scale-x-100 group-aria-[current=page]/nav:scale-x-100" />
              </Link>
              <MegaMenu item={item} />
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

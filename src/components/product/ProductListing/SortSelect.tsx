"use client";

import { ArrowUpDown } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { ProductSort } from "@/services/product";

const options: Array<{ value: ProductSort; label: string }> = [
  { value: "newest", label: "Newest" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
  { value: "rating", label: "Highest rated" },
];

export function SortSelect({ value }: { value: ProductSort }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  return (
    <label className="border-border bg-surface relative flex min-h-11 flex-1 items-center rounded-xl border lg:flex-none">
      <ArrowUpDown
        aria-hidden
        className="text-muted-foreground pointer-events-none absolute left-3 size-4 lg:hidden"
      />
      <span className="sr-only">Sort products</span>
      <select
        value={value}
        onChange={(event) => {
          const params = new URLSearchParams(searchParams.toString());
          const sort =
            options.find((option) => option.value === event.target.value)
              ?.value ?? "newest";
          if (sort === "newest") params.delete("sort");
          else params.set("sort", sort);
          params.delete("page");
          router.push(params.size ? `${pathname}?${params}` : pathname, {
            scroll: false,
          });
        }}
        className="h-11 w-full cursor-pointer appearance-none bg-transparent pr-8 pl-9 text-sm font-semibold outline-none lg:min-w-48 lg:pl-4"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

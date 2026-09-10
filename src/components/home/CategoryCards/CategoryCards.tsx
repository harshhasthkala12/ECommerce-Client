"use client";

import Image from "next/image";
import Link from "next/link";
import { useCategories } from "@/hooks/category";

function CategorySkeleton() {
  return (
    <div role="status" aria-label="Loading collections">
      <ul
        aria-hidden="true"
        className="flex snap-x snap-mandatory scroll-px-2 [scrollbar-width:none] gap-4 overflow-x-auto overscroll-x-contain scroll-smooth px-2 py-2 [-webkit-overflow-scrolling:touch] sm:gap-6 lg:gap-8 [&::-webkit-scrollbar]:hidden"
      >
        {Array.from({ length: 8 }, (_, index) => (
          <li
            key={index}
            className="w-24 shrink-0 snap-start sm:w-28 lg:w-32 xl:w-34"
          >
            <div className="bg-muted size-24 animate-pulse rounded-full sm:size-28 lg:size-32 xl:size-34" />
            <div className="bg-muted mx-auto mt-3 h-3 w-3/4 animate-pulse rounded-full" />
          </li>
        ))}
      </ul>
      <span className="sr-only">Loading collections...</span>
    </div>
  );
}

export function CategoryCards() {
  const query = useCategories();
  if (query.isLoading) return <CategorySkeleton />;
  if (query.isError)
    return (
      <div className="border-border bg-muted rounded-xl border px-6 py-12 text-center">
        <p className="font-display text-h4">Collections could not be loaded.</p>
        <button
          type="button"
          onClick={() => void query.refetch()}
          className="button-base border-border bg-surface text-foreground hover:bg-background mt-5 border px-5"
        >
          Try again
        </button>
      </div>
    );
  const categories = (query.data?.data ?? []).filter(
    (category) => category.level === 0,
  );
  if (!categories.length)
    return (
      <div className="border-border bg-muted text-small text-muted-foreground rounded-xl border px-6 py-12 text-center">
        No collections are available yet.
      </div>
    );

  return (
    <ul
      aria-label="Product collections"
      className="flex snap-x snap-mandatory scroll-px-2 [scrollbar-width:none] gap-4 overflow-x-auto overscroll-x-contain scroll-smooth px-2 py-2 [-webkit-overflow-scrolling:touch] sm:gap-6 lg:gap-8 [&::-webkit-scrollbar]:hidden"
    >
      {categories.map((category) => (
        <li
          key={category.id}
          className="w-24 shrink-0 snap-start sm:w-28 lg:w-32 xl:w-34"
        >
          <Link
            href={`/products?category=${encodeURIComponent(category.slug)}`}
            aria-label={`Shop the ${category.name} collection`}
            className="group focus-visible:ring-ring flex min-h-11 cursor-pointer flex-col items-center rounded-xl text-center outline-none focus-visible:ring-2 focus-visible:ring-offset-4"
          >
            <span className="border-border/70 bg-muted relative block size-24 overflow-hidden rounded-full border sm:size-28 lg:size-32 xl:size-34">
              <Image
                src={category.image?.url ?? "/images/utils/no-image.jpg"}
                alt={`${category.name} collection`}
                fill
                loading="lazy"
                sizes="(max-width: 639px) 96px, (max-width: 1023px) 112px, (max-width: 1279px) 128px, 136px"
                className="transform-gpu object-cover transition-transform duration-300 ease-out motion-safe:[@media(hover:hover)]:group-hover:scale-105"
              />
            </span>
            <span className="text-foreground mt-3 line-clamp-2 text-sm leading-5 font-medium sm:text-[0.9375rem]">
              {category.name}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

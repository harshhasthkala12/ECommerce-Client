"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useCategories } from "@/hooks/category";

type Props = { variant: "featured" | "occasion" };

function CategorySkeleton({
  count,
  variant,
}: {
  count: number;
  variant: Props["variant"];
}) {
  return (
    <div
      className={
        variant === "featured"
          ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          : "grid gap-4 sm:grid-cols-2 md:grid-cols-6"
      }
    >
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          aria-hidden
          className={`bg-border animate-pulse rounded-xl ${variant === "featured" ? "min-h-80 sm:min-h-[24rem] lg:min-h-[28rem]" : `min-h-72 sm:min-h-80 md:col-span-2 md:min-h-[22rem] ${index < 2 ? "md:col-span-3" : ""}`}`}
        />
      ))}
    </div>
  );
}

export function CategoryCards({ variant }: Props) {
  const query = useCategories();
  const limit = variant === "featured" ? 3 : 5;
  if (query.isLoading)
    return <CategorySkeleton count={limit} variant={variant} />;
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
  const categories = (query.data?.data ?? []).slice(0, limit);
  if (!categories.length)
    return (
      <div className="border-border bg-muted text-small text-muted-foreground rounded-xl border px-6 py-12 text-center">
        No collections are available yet.
      </div>
    );

  return (
    <div
      className={
        variant === "featured"
          ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          : "grid gap-4 sm:grid-cols-2 md:grid-cols-6"
      }
    >
      {categories.map((category, index) => {
        const featured = variant === "featured";
        return (
          <Link
            key={category.id}
            href={`/products?category=${encodeURIComponent(category.slug)}`}
            className={`group relative min-h-11 overflow-hidden rounded-xl ${featured ? `min-h-80 sm:min-h-[24rem] lg:min-h-[28rem] ${index === 0 ? "sm:col-span-2 lg:col-span-1" : ""}` : `min-h-72 sm:min-h-80 md:col-span-2 md:min-h-[22rem] ${index < 2 ? "md:col-span-3" : ""}`}`}
          >
            <Image
              src={category.image?.url ?? "/images/utils/no-image.jpg"}
              alt={category.name}
              fill
              sizes={
                featured
                  ? "(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 33vw"
                  : "(max-width: 639px) 100vw, (max-width: 767px) 50vw, 33vw"
              }
              className="object-cover transition-transform duration-500 ease-out motion-safe:[@media(hover:hover)]:group-hover:scale-[1.025]"
            />
            <div className="from-foreground/75 absolute inset-0 bg-gradient-to-t via-transparent to-transparent" />
            <div className="text-primary-foreground absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5 sm:p-7 lg:p-8">
              <div>
                {category.description ? (
                  <p className="text-caption mb-2 line-clamp-2 tracking-[0.16em] uppercase opacity-80">
                    {category.description}
                  </p>
                ) : null}
                {/* TODO: Add a category eyebrow field in the API if distinct eyebrow copy is required. */}
                <h3 className="font-display text-h3">{category.name}</h3>
                {Number.isFinite(category.productCount) ? (
                  <p className="mt-2 text-sm opacity-80">
                    {category.productCount}{" "}
                    {category.productCount === 1 ? "Product" : "Products"}
                  </p>
                ) : null}
              </div>
              <ArrowUpRight
                aria-hidden
                className="size-5 shrink-0 transition-transform group-hover:translate-x-1 group-hover:-translate-y-1"
              />
            </div>
          </Link>
        );
      })}
    </div>
  );
}

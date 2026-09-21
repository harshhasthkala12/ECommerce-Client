import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { Category, CategoryTreeNode } from "@/types";
import { categoryHref } from "@/lib/category";

export function CategoryCard({
  category,
  priority = false,
}: {
  category: Category | CategoryTreeNode;
  priority?: boolean;
}) {
  const image = category.image;
  const children = category.children.filter(
    (child): child is CategoryTreeNode => typeof child !== "string",
  );

  return (
    <article className="group min-w-0">
      <Link
        href={categoryHref(category.slug, category.level)}
        className="focus-visible:ring-ring block rounded-2xl focus-visible:ring-2 focus-visible:ring-offset-4 focus-visible:outline-none"
      >
        <div className="bg-muted relative aspect-[4/3] overflow-hidden rounded-2xl">
          {image?.url ? (
            <Image
              src={image.url}
              alt={category.name}
              fill
              priority={priority}
              sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 33vw"
              className="object-cover transition-transform duration-500 group-hover:scale-[1.025]"
            />
          ) : (
            <div className="from-muted to-surface absolute inset-0 flex items-end bg-gradient-to-br p-6 sm:p-8">
              <span
                aria-hidden
                className="font-display text-primary/10 absolute top-1/2 right-5 -translate-y-1/2 text-[clamp(5rem,12vw,9rem)] leading-none"
              >
                {category.name.charAt(0)}
              </span>
              <div className="border-primary/20 h-px w-16 border-t" />
            </div>
          )}
          <span className="bg-surface text-foreground shadow-soft center absolute top-4 right-4 size-11 rounded-full transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
            <ArrowUpRight aria-hidden className="size-4" />
          </span>
        </div>
        <div className="pt-5">
          <h2 className="font-display text-2xl sm:text-3xl">{category.name}</h2>
          {Number.isFinite(category.productCount) ? (
            <p className="text-muted-foreground mt-2 text-sm">
              {category.productCount}{" "}
              {category.productCount === 1 ? "Product" : "Products"}
            </p>
          ) : null}
          {category.description ? (
            <p className="text-muted-foreground mt-2 line-clamp-2 text-sm leading-6">
              {category.description}
            </p>
          ) : (
            <p className="text-muted-foreground mt-2 text-sm">
              Explore the collection
            </p>
          )}
        </div>
      </Link>

      {children.length ? (
        <div className="border-border mt-5 border-t pt-4">
          <p className="text-muted-foreground mb-2 text-xs font-semibold tracking-[0.12em] uppercase">
            Within this collection
          </p>
          <div className="flex flex-wrap gap-2">
            {children.map((child) => (
              <div key={child.id} className="contents">
                <Link
                  href={categoryHref(child.slug, child.level)}
                  className="border-border hover:border-primary/35 hover:bg-muted inline-flex min-h-11 items-center rounded-full border px-4 text-sm transition-colors"
                >
                  {child.name}
                </Link>
                {child.children.map((subcategory) => (
                  <Link
                    key={subcategory.id}
                    href={categoryHref(subcategory.slug, subcategory.level)}
                    className="text-muted-foreground hover:text-foreground decoration-border inline-flex min-h-11 items-center px-2 text-xs underline underline-offset-4"
                  >
                    {subcategory.name}
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </article>
  );
}

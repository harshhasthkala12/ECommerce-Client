import Link from "next/link";
import { ProductCard } from "@/components/home/ProductShelf/ProductCard";
import { ProductListTracker } from "@/components/analytics/EcommerceTrackers";
import { productToAnalyticsItem } from "@/lib/analytics";
import type { Product } from "@/types";

export function ProductGrid({
  products,
  clearHref = "/products",
  itemListId = "products",
  itemListName = "Products",
}: {
  products: Product[];
  clearHref?: string;
  itemListId?: string;
  itemListName?: string;
}) {
  if (!products.length) {
    return (
      <div className="border-border flex min-h-80 flex-col items-center justify-center rounded-2xl border px-6 text-center">
        <p className="font-display text-3xl">No products found</p>
        <p className="text-muted-foreground mt-3 max-w-sm">
          Try adjusting your filters or search to discover something else.
        </p>
        <Link
          href={clearHref}
          className="button-base bg-foreground text-background mt-7 rounded-full"
        >
          Clear filters
        </Link>
      </div>
    );
  }
  return (
    <>
      <ProductListTracker
        itemListId={itemListId}
        itemListName={itemListName}
        items={products.map((product, index) =>
          productToAnalyticsItem(product, {
            index,
            itemListId,
            itemListName,
          }),
        )}
      />
      <div className="grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-5 lg:grid-cols-3 xl:grid-cols-4 xl:gap-x-6">
        {products.map((product, index) => (
          <ProductCard
            key={product._id}
            product={product}
            priority={index < 4}
          />
        ))}
      </div>
    </>
  );
}

"use client";

import { useFeaturedProducts, useNewArrivals } from "@/hooks/product";
import { ProductCard } from "./ProductCard";
import { ProductGridSkeleton } from "./ProductSkeleton";
import { ProductListTracker } from "@/components/analytics/EcommerceTrackers";
import { productToAnalyticsItem } from "@/lib/analytics";

type Props = { kind: "featured" | "new" };

export function ProductShelf({ kind }: Props) {
  const featured = useFeaturedProducts(
    { limit: 8 },
    { enabled: kind === "featured" },
  );
  const arrivals = useNewArrivals({ limit: 8 }, { enabled: kind === "new" });
  const query = kind === "featured" ? featured : arrivals;

  if (query.isLoading) return <ProductGridSkeleton />;
  if (query.isError)
    return (
      <div className="border-border bg-muted rounded-xl border px-6 py-12 text-center">
        <p className="font-display text-h4">
          Our collection is being arranged.
        </p>
        <p className="text-small text-muted-foreground mt-2">
          Please check back in a moment to discover our latest pieces.
        </p>
        <button
          type="button"
          onClick={() => void query.refetch()}
          className="button-base border-border bg-surface text-foreground hover:bg-background mt-5 border px-5"
        >
          Try again
        </button>
      </div>
    );
  const products = query.data?.data.data ?? [];
  if (!products.length)
    return (
      <div className="border-border bg-muted text-small text-muted-foreground rounded-xl border px-6 py-12 text-center">
        No products are available yet.
      </div>
    );
  return (
    <>
      <ProductListTracker
        itemListId={kind === "featured" ? "featured_products" : "new_arrivals"}
        itemListName={
          kind === "featured" ? "Featured products" : "New arrivals"
        }
        items={products.map((product, index) =>
          productToAnalyticsItem(product, {
            index,
            itemListId:
              kind === "featured" ? "featured_products" : "new_arrivals",
            itemListName:
              kind === "featured" ? "Featured products" : "New arrivals",
          }),
        )}
      />
      <div className="grid grid-cols-1 gap-x-4 gap-y-9 min-[390px]:grid-cols-2 md:grid-cols-3 md:gap-6 lg:grid-cols-4">
        {products.map((product) => (
          <ProductCard
            key={product._id}
            product={product}
            label={kind === "new" ? "New" : undefined}
          />
        ))}
      </div>
    </>
  );
}

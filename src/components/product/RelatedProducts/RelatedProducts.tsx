import { ProductCard } from "@/components/home/ProductShelf/ProductCard";
import { productService } from "@/services/product";
import type { Product } from "@/types";
import { ProductListTracker } from "@/components/analytics/EcommerceTrackers";
import { productToAnalyticsItem } from "@/lib/analytics";

export async function RelatedProducts({
  productMongoId,
}: {
  productMongoId: string;
}) {
  let products: Product[] = [];

  try {
    const response = await productService.getRelatedProducts(productMongoId, {
      limit: 4,
    });

    products = response.data.data ?? [];
  } catch {
    return null;
  }

  if (products.length === 0) return null;
  return (
    <section aria-labelledby="related-title" className="py-16 sm:py-24">
      <ProductListTracker
        itemListId="related_products"
        itemListName="Related products"
        items={products.map((product, index) =>
          productToAnalyticsItem(product, {
            index,
            itemListId: "related_products",
            itemListName: "Related products",
          }),
        )}
      />
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-muted-foreground text-xs font-medium tracking-[0.16em] uppercase">
            Continue exploring
          </p>
          <h2
            id="related-title"
            className="font-display mt-3 text-3xl sm:text-4xl"
          >
            You may also love
          </h2>
        </div>
      </div>
      <div className="mt-9 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 sm:grid sm:grid-cols-2 sm:overflow-visible lg:grid-cols-4 lg:gap-6">
        {products.map((product) => (
          <div
            key={product._id}
            className="w-[78vw] max-w-72 shrink-0 snap-start sm:w-auto sm:max-w-none"
          >
            <ProductCard product={product} />
          </div>
        ))}
      </div>
    </section>
  );
}

export function RelatedProductsSkeleton() {
  return (
    <section className="py-16 sm:py-24" aria-label="Loading related products">
      <div className="bg-muted h-4 w-32 animate-pulse rounded" />
      <div className="bg-muted mt-4 h-10 w-64 animate-pulse rounded" />
      <div className="mt-9 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="animate-pulse">
            <div className="bg-muted aspect-[4/5] rounded-xl" />
            <div className="bg-muted mt-4 h-4 w-3/4 rounded" />
          </div>
        ))}
      </div>
    </section>
  );
}

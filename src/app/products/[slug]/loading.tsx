import { RelatedProductsSkeleton } from "@/components/product";

export default function ProductLoading() {
  return (
    <div
      className="container-wrapper animate-pulse py-6 sm:py-10 lg:py-14"
      aria-label="Loading product"
    >
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(22rem,.85fr)] lg:gap-16 xl:gap-24">
        <div>
          <div className="bg-muted aspect-[4/5] rounded-2xl lg:aspect-square" />
          <div className="mt-3 flex gap-2">
            {Array.from({ length: 4 }, (_, index) => (
              <div
                key={index}
                className="bg-muted size-16 rounded-lg sm:size-20"
              />
            ))}
          </div>
        </div>
        <div className="pt-2">
          <div className="bg-muted h-3 w-24 rounded" />
          <div className="bg-muted mt-5 h-14 w-4/5 rounded" />
          <div className="bg-muted mt-5 h-4 w-full rounded" />
          <div className="bg-muted mt-2 h-4 w-2/3 rounded" />
          <div className="border-border mt-7 border-y py-6">
            <div className="bg-muted h-8 w-32 rounded" />
            <div className="bg-muted mt-4 h-3 w-44 rounded" />
          </div>
          <div className="bg-muted mt-8 h-14 w-full rounded-full" />
        </div>
      </div>
      <div className="bg-muted mt-14 h-28 rounded-2xl" />
      <RelatedProductsSkeleton />
    </div>
  );
}

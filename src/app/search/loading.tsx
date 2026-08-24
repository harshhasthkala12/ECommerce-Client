import { ProductSkeleton } from "@/components/home/ProductShelf/ProductSkeleton";

export default function SearchLoading() {
  return (
    <main
      className="container-wrapper pt-10 pb-24 sm:pt-14"
      aria-label="Loading search results"
    >
      <div className="animate-pulse pb-10 sm:pb-12">
        <div className="bg-muted h-3 w-36 rounded" />
        <div className="bg-muted mt-5 h-12 max-w-xl rounded" />
        <div className="bg-muted mt-4 h-4 w-24 rounded" />
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-5 lg:grid-cols-3 xl:grid-cols-4 xl:gap-x-6">
        {Array.from({ length: 8 }, (_, index) => (
          <ProductSkeleton key={index} />
        ))}
      </div>
    </main>
  );
}

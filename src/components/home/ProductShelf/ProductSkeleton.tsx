export function ProductSkeleton() {
  return (
    <div aria-hidden className="animate-pulse">
      <div className="bg-muted aspect-[4/5] rounded-xl" />
      <div className="bg-muted mt-4 h-3 w-20 rounded" />
      <div className="bg-muted mt-3 h-4 w-3/4 rounded" />
      <div className="bg-muted mt-3 h-4 w-24 rounded" />
    </div>
  );
}

export function ProductGridSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-x-4 gap-y-9 min-[390px]:grid-cols-2 md:grid-cols-3 md:gap-6 lg:grid-cols-4">
      {Array.from({ length: 4 }, (_, i) => (
        <ProductSkeleton key={i} />
      ))}
    </div>
  );
}

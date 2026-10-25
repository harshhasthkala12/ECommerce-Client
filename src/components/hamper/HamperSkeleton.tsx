export function HamperCardSkeleton() {
  return (
    <div aria-hidden className="animate-skeleton">
      <div className="bg-muted aspect-[4/5] rounded-xl" />
      <div className="bg-muted mt-4 h-3 w-24 rounded" />
      <div className="bg-muted mt-3 h-6 w-4/5 rounded" />
      <div className="bg-muted mt-3 h-4 w-full rounded" />
      <div className="bg-muted mt-2 h-4 w-3/4 rounded" />
      <div className="bg-muted mt-4 h-5 w-28 rounded" />
    </div>
  );
}

export function HamperGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-x-4 gap-y-11 min-[390px]:grid-cols-2 sm:gap-x-5 md:grid-cols-3 md:gap-y-14 xl:grid-cols-4 xl:gap-x-6">
      {Array.from({ length: count }, (_, index) => (
        <HamperCardSkeleton key={index} />
      ))}
    </div>
  );
}

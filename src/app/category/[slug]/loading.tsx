export default function CategoryLoading() {
  return (
    <main
      className="container-wrapper pb-24"
      role="status"
      aria-label="Loading collection"
    >
      <div aria-hidden>
        <div className="bg-muted mt-8 h-4 w-44 animate-pulse rounded" />
        <div className="border-border grid gap-8 border-b pt-12 pb-16 lg:grid-cols-2">
          <div className="space-y-5">
            <div className="bg-muted h-3 w-32 animate-pulse rounded" />
            <div className="bg-muted h-24 max-w-md animate-pulse rounded-xl" />
            <div className="bg-muted h-16 max-w-xl animate-pulse rounded-xl" />
          </div>
          <div className="bg-muted aspect-[16/10] animate-pulse rounded-2xl" />
        </div>
        <div className="pt-14 sm:pt-20">
          <div className="bg-muted h-8 w-44 animate-pulse rounded" />
          <div className="mt-8 grid grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))] gap-6">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index}>
                <div className="bg-muted aspect-[4/3] animate-pulse rounded-2xl" />
                <div className="bg-muted mt-5 h-6 w-3/4 animate-pulse rounded" />
              </div>
            ))}
          </div>
        </div>
      </div>
      <span className="sr-only">Loading collection...</span>
    </main>
  );
}

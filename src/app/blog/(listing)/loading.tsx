function BlogCardSkeleton() {
  return (
    <div className="animate-skeleton">
      <div className="bg-muted aspect-[16/10] rounded-2xl" />
      <div className="bg-muted mt-5 h-3 w-48 rounded" />
      <div className="bg-muted mt-4 h-8 w-4/5 rounded" />
      <div className="bg-muted mt-4 h-4 w-full rounded" />
      <div className="bg-muted mt-2 h-4 w-2/3 rounded" />
    </div>
  );
}

export default function BlogLoading() {
  return (
    <main
      className="container-wrapper pb-24 sm:pb-32"
      aria-label="Loading blog"
    >
      <div className="bg-muted mt-8 h-4 w-28 animate-pulse rounded" />
      <header className="border-border grid gap-8 border-b pt-14 pb-18 lg:grid-cols-2 lg:items-end">
        <div>
          <div className="bg-muted h-3 w-40 animate-pulse rounded" />
          <div className="bg-muted mt-6 h-24 max-w-lg animate-pulse rounded-2xl" />
        </div>
        <div className="bg-muted h-20 max-w-lg animate-pulse rounded-xl" />
      </header>
      <section className="pt-20">
        <div className="bg-muted mb-12 h-10 w-52 animate-pulse rounded" />
        <div className="grid grid-cols-1 gap-x-6 gap-y-14 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-8">
          {Array.from({ length: 6 }, (_, index) => (
            <BlogCardSkeleton key={index} />
          ))}
        </div>
      </section>
    </main>
  );
}

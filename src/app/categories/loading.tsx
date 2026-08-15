function CategorySkeleton() {
  return (
    <div className="animate-skeleton">
      <div className="bg-muted aspect-[4/3] rounded-2xl" />
      <div className="bg-muted mt-5 h-8 w-2/3 rounded" />
      <div className="bg-muted mt-3 h-4 w-36 rounded" />
    </div>
  );
}

export default function CategoriesLoading() {
  return (
    <main className="container-wrapper pb-24 sm:pb-32">
      <div className="bg-muted mt-8 h-4 w-32 animate-pulse rounded" />
      <header className="border-border grid gap-8 border-b pt-16 pb-20 lg:grid-cols-2 lg:items-end">
        <div>
          <div className="bg-muted h-3 w-44 animate-pulse rounded" />
          <div className="bg-muted mt-6 h-36 max-w-xl animate-pulse rounded-2xl" />
        </div>
        <div className="bg-muted h-20 max-w-lg animate-pulse rounded-xl" />
      </header>
      <section className="pt-20">
        <div className="bg-muted mb-12 h-10 w-52 animate-pulse rounded" />
        <div className="grid grid-cols-1 gap-x-5 gap-y-14 min-[30rem]:grid-cols-2 sm:gap-y-16 lg:grid-cols-3 lg:gap-x-7 xl:gap-x-9">
          {Array.from({ length: 9 }, (_, index) => (
            <CategorySkeleton key={index} />
          ))}
        </div>
      </section>
    </main>
  );
}

import { HamperGridSkeleton } from "@/components/hamper";

export default function HampersLoading() {
  return (
    <main className="container-wrapper pb-24 sm:pb-32">
      <div className="border-border border-b pt-20 pb-12 sm:pt-24 sm:pb-16">
        <div className="bg-muted h-3 w-40 animate-pulse rounded" />
        <div className="bg-muted mt-5 h-14 max-w-xl animate-pulse rounded-xl sm:h-20" />
        <div className="bg-muted mt-6 h-5 max-w-2xl animate-pulse rounded" />
      </div>
      <section className="pt-14 sm:pt-20" aria-label="Loading hampers">
        <div className="mb-9 sm:mb-12">
          <div className="bg-muted h-3 w-20 animate-pulse rounded" />
          <div className="bg-muted mt-4 h-9 w-52 animate-pulse rounded-lg" />
          <div className="bg-muted mt-4 h-4 max-w-lg animate-pulse rounded" />
        </div>
        <HamperGridSkeleton />
      </section>
    </main>
  );
}

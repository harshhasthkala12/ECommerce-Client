import Link from "next/link";

export function HamperEmptyState() {
  return (
    <div className="border-border flex min-h-80 flex-col items-center justify-center rounded-2xl border px-6 text-center">
      <p className="text-primary text-xs font-semibold tracking-[0.18em] uppercase">
        More thoughtful gifts are coming
      </p>
      <h2 className="font-display mt-4 text-3xl sm:text-4xl">
        No hampers available right now
      </h2>
      <p className="text-muted-foreground mt-3 max-w-md leading-7">
        We are putting together new combinations with care. In the meantime,
        explore our handcrafted gifts.
      </p>
      <Link
        href="/products"
        className="button-base bg-foreground text-background mt-7 rounded-full"
      >
        Browse all products
      </Link>
    </div>
  );
}

export function HamperErrorState({ onRetry }: { onRetry?: () => void }) {
  return (
    <div className="mx-auto max-w-md text-center">
      <p className="text-primary text-xs font-semibold tracking-[0.18em] uppercase">
        We hit a snag
      </p>
      <h1 className="font-display mt-4 text-4xl">Hampers are unavailable</h1>
      <p className="text-muted-foreground mt-4 leading-7">
        We could not load the collection right now. Please try again in a
        moment.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        {onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="button-base bg-foreground text-background rounded-full"
          >
            Try again
          </button>
        ) : null}
        <Link
          href="/"
          className="button-base border-border rounded-full border"
        >
          Go home
        </Link>
      </div>
    </div>
  );
}

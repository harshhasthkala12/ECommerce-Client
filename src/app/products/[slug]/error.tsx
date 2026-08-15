"use client";

import Link from "next/link";

export default function ProductError({
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  return (
    <section className="container-wrapper center min-h-[60vh] py-20 text-center">
      <div className="max-w-md">
        <p className="text-muted-foreground text-xs font-medium tracking-[0.18em] uppercase">
          A temporary pause
        </p>
        <h1 className="font-display mt-4 text-4xl">
          We couldn’t bring this piece into view.
        </h1>
        <p className="text-muted-foreground mt-5 leading-7">
          Please try again. If the issue continues, our collection is still
          waiting for you.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <button
            type="button"
            onClick={unstable_retry}
            className="button-base bg-foreground text-background rounded-full px-6"
          >
            Try again
          </button>
          <Link
            href="/products"
            className="button-base border-border rounded-full border px-6"
          >
            Browse products
          </Link>
        </div>
      </div>
    </section>
  );
}

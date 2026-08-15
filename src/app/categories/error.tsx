"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function CategoriesError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Category listing failed", error);
  }, [error]);

  return (
    <main className="container-wrapper flex min-h-[60vh] items-center justify-center py-20">
      <div className="max-w-md text-center">
        <p className="text-primary text-xs font-semibold tracking-[0.18em] uppercase">
          We hit a snag
        </p>
        <h1 className="font-display mt-4 text-4xl">Something went wrong</h1>
        <p className="text-muted-foreground mt-4 leading-7">
          We couldn’t load the collections right now. Please try again in a
          moment.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="button-base bg-foreground text-background rounded-full"
          >
            Try again
          </button>
          <Link href="/" className="button-base border-border rounded-full border">
            Go home
          </Link>
        </div>
      </div>
    </main>
  );
}

"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function BlogError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Blog page failed", error);
  }, [error]);

  return (
    <main className="container-wrapper flex min-h-[60vh] items-center justify-center py-20">
      <div className="max-w-md text-center">
        <p className="text-primary text-xs font-semibold tracking-[0.18em] uppercase">
          A temporary pause
        </p>
        <h1 className="font-display mt-4 text-4xl">
          We couldn’t load our stories.
        </h1>
        <p className="text-muted-foreground mt-4 leading-7">
          Please try again in a moment. More gifting inspiration will be waiting
          for you.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="button-base bg-foreground text-background rounded-full"
          >
            Try again
          </button>
          <Link
            href="/"
            className="button-base border-border rounded-full border"
          >
            Go home
          </Link>
        </div>
      </div>
    </main>
  );
}

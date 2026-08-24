"use client";

import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function SearchError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="container-wrapper flex min-h-[28rem] items-center justify-center py-16">
      <div className="border-border flex w-full max-w-xl flex-col items-center rounded-2xl border px-6 py-14 text-center">
        <AlertCircle aria-hidden className="text-primary size-8" />
        <h1 className="font-display mt-5 text-3xl">Search is unavailable</h1>
        <p className="text-muted-foreground mt-3">
          Something went wrong while loading products.
        </p>
        <Button type="button" onClick={reset} className="mt-7 rounded-full">
          Retry
        </Button>
      </div>
    </main>
  );
}

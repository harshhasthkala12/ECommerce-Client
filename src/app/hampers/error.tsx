"use client";

import { useEffect } from "react";
import { HamperErrorState } from "@/components/hamper";

export default function HampersError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Hamper listing failed", error);
  }, [error]);

  return (
    <main className="container-wrapper flex min-h-[60vh] items-center justify-center py-20">
      <HamperErrorState onRetry={reset} />
    </main>
  );
}

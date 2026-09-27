"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { pushEvent } from "@/lib/gtm";

export function PageTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = searchParams.toString();
  const pagePath = query ? `${pathname}?${query}` : pathname;
  const lastPage = useRef<string | null>(null);

  useEffect(() => {
    if (lastPage.current === pagePath) return;
    lastPage.current = pagePath;

    pushEvent({
      event: "page_view",
      page_path: pagePath,
      page_location: window.location.href,
      page_title: document.title,
    });
  }, [pagePath]);

  return null;
}

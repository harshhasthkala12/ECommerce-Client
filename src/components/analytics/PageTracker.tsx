"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { pushEvent } from "@/lib/gtm";
import { analyticsPageUrl } from "@/lib/analytics-url";

export function PageTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = searchParams.toString();
  const pagePath = query ? `${pathname}?${query}` : pathname;
  const lastPage = useRef<string | null>(null);

  useEffect(() => {
    if (lastPage.current === pagePath) return;
    lastPage.current = pagePath;

    const safePage = analyticsPageUrl(window.location.href);

    pushEvent({
      event: "page_view",
      ...safePage,
      page_title: safePage.page_path.split("?")[0],
    });
  }, [pagePath]);

  return null;
}

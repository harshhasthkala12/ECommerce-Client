"use client";

import { useEffect, useRef } from "react";
import {
  ANALYTICS_CURRENCY,
  trackEcommerceEvent,
  type AnalyticsItem,
} from "@/lib/analytics";
import { pushEvent } from "@/lib/gtm";

export function ProductViewTracker({ item }: { item: AnalyticsItem }) {
  const tracked = useRef(false);

  useEffect(() => {
    if (tracked.current) return;
    tracked.current = true;
    trackEcommerceEvent("view_item", {
      currency: ANALYTICS_CURRENCY,
      value: item.price,
      items: [{ ...item, quantity: 1 }],
    });
  }, [item]);

  return null;
}

export function ProductListTracker({
  items,
  itemListId,
  itemListName,
}: {
  items: AnalyticsItem[];
  itemListId: string;
  itemListName: string;
}) {
  const lastList = useRef<string | null>(null);
  const signature = `${itemListId}:${items.map((item) => item.item_id).join(",")}`;

  useEffect(() => {
    if (!items.length || lastList.current === signature) return;
    lastList.current = signature;
    trackEcommerceEvent("view_item_list", {
      item_list_id: itemListId,
      item_list_name: itemListName,
      items,
    });
  }, [itemListId, itemListName, items, signature]);

  return null;
}

export function SearchTracker({ searchTerm }: { searchTerm: string }) {
  const lastSearch = useRef<string | null>(null);

  useEffect(() => {
    if (!searchTerm || lastSearch.current === searchTerm) return;
    lastSearch.current = searchTerm;
    // Free-text search can contain names, email addresses, phone numbers or OTPs.
    pushEvent({ event: "search" });
  }, [searchTerm]);

  return null;
}

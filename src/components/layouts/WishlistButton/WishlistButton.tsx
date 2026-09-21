"use client";

import Link from "next/link";
import { Heart } from "lucide-react";
import { useWishlistProductIds } from "@/features/wishlist/store/wishlist-hooks";

export function WishlistButton() {
  const count = useWishlistProductIds().length;
  return (
    <Link
      href="/wishlist"
      aria-label={count ? `Wishlist (${count} saved items)` : "Wishlist"}
      className="center text-foreground hover:bg-muted size-11 rounded-full transition-colors"
    >
      <Heart
        aria-hidden="true"
        className={`size-[1.125rem] ${count ? "text-primary fill-current" : ""}`}
        strokeWidth={1.6}
      />
    </Link>
  );
}

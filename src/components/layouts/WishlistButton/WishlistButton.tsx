import Link from "next/link";
import { Heart } from "lucide-react";

export function WishlistButton() {
  return (
    <Link
      href="/wishlist"
      aria-label="Wishlist"
      className="center text-foreground hover:bg-muted size-11 rounded-full transition-colors"
    >
      <Heart aria-hidden="true" className="size-[1.125rem]" strokeWidth={1.6} />
    </Link>
  );
}

import type { Metadata } from "next";
import { WishlistView } from "@/features/wishlist";

export const metadata: Metadata = {
  title: "Wishlist",
  description: "Your saved Harsh Hasthkala pieces.",
  robots: { index: false, follow: false },
};

export default function WishlistPage() {
  return (
    <div className="container-wrapper flex-1 py-12 sm:py-20">
      <WishlistView />
    </div>
  );
}

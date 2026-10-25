import type { Metadata } from "next";
import { CartPage } from "@/features/cart/components/CartPage";

export const metadata: Metadata = {
  title: "Shopping Bag",
  description: "Review the items in your shopping bag.",
  robots: { index: false, follow: false },
};
export default function Page() {
  return <CartPage />;
}

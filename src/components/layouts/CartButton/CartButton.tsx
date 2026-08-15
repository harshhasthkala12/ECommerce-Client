"use client";

import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { useAppSelector } from "@/hooks";
import {
  selectCartHydrated,
  selectCartItemCount,
} from "@/features/cart";

export function CartButton() {
  const count = useAppSelector(selectCartItemCount);
  const hydrated = useAppSelector(selectCartHydrated);

  return (
    <Link
      href="/cart"
      aria-label={
        hydrated
          ? `Shopping bag, ${count} ${count === 1 ? "item" : "items"}`
          : "Shopping bag"
      }
      className="group center text-foreground hover:bg-muted relative size-11 rounded-full transition-colors"
    >
      <ShoppingBag
        aria-hidden="true"
        className="size-5"
      />

      <span
        aria-hidden="true"
        className={`center bg-primary text-primary-foreground absolute top-0 right-0 min-h-4 min-w-4 rounded-full px-1 text-[0.625rem] font-semibold transition-[opacity,transform] duration-200 ${!hydrated || count === 0
            ? "scale-75 opacity-0"
            : "scale-100 opacity-100"
          }`}
      >
        {count > 99 ? "99+" : count}
      </span>
    </Link>
  );
}
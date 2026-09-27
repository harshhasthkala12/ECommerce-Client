"use client";

import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/hooks";
import { clearCart, getCartItemKey } from "../store/cart-slice";
import {
  selectCartHydrated,
  selectCartIsEmpty,
  selectCartItems,
} from "../store/cart-selectors";
import { CartLineItem } from "./CartLineItem";
import { CartSummary } from "./CartSummary";
import { trackCartEvent } from "@/lib/analytics";

export function CartPage() {
  const dispatch = useAppDispatch();
  const items = useAppSelector(selectCartItems);
  const empty = useAppSelector(selectCartIsEmpty);
  const hydrated = useAppSelector(selectCartHydrated);
  if (!hydrated)
    return (
      <div className="container-wrapper py-16">
        <div className="bg-muted h-56 animate-pulse rounded-2xl" />
      </div>
    );
  if (empty)
    return (
      <div className="container-wrapper center min-h-[60vh] flex-col py-16 text-center">
        <span className="bg-muted center size-24 rounded-full">
          <ShoppingBag className="text-muted-foreground size-10" />
        </span>
        <h1 className="font-display mt-6 text-4xl">Your bag is empty</h1>
        <p className="text-muted-foreground mt-3">
          Fill it with something meaningful.
        </p>
        <Link
          href="/products"
          className="button-base bg-foreground text-background mt-7 rounded-full"
        >
          Continue shopping
        </Link>
      </div>
    );
  return (
    <div className="container-wrapper py-10 sm:py-14">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-primary text-xs font-semibold tracking-widest uppercase">
            Shopping bag
          </p>
          <h1 className="font-display mt-2 text-4xl sm:text-5xl">Your cart</h1>
        </div>
        <button
          type="button"
          onClick={() => {
            trackCartEvent("remove_from_cart", items);
            dispatch(clearCart());
          }}
          className="text-muted-foreground hover:text-danger min-h-11 text-sm underline underline-offset-4"
        >
          Clear cart
        </button>
      </div>
      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section
          aria-label="Cart items"
          className="divide-border border-border divide-y border-y"
        >
          {items.map((item) => (
            <CartLineItem key={getCartItemKey(item)} item={item} />
          ))}
        </section>
        <CartSummary />
      </div>
    </div>
  );
}

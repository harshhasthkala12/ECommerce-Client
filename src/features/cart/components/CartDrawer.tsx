"use client";

import Link from "next/link";
import { ShoppingBag, X } from "lucide-react";
import { useCallback, useEffect, useRef } from "react";
import { useAppDispatch, useAppSelector } from "@/hooks";
import { selectActiveModal, setActiveModal } from "@/features/ui";
import {
  selectCartHydrated,
  selectCartIsEmpty,
  selectCartItems,
} from "../store/cart-selectors";
import { CartLineItem } from "./CartLineItem";
import { CartSummary } from "./CartSummary";
import { getCartItemKey } from "../store/cart-slice";

export function CartDrawer() {
  const dispatch = useAppDispatch();
  const open = useAppSelector(selectActiveModal) === "cart";
  const hydrated = useAppSelector(selectCartHydrated);
  const empty = useAppSelector(selectCartIsEmpty);
  const items = useAppSelector(selectCartItems);
  const close = useCallback(() => dispatch(setActiveModal(null)), [dispatch]);
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButton.current?.focus();
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", escape);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", escape);
    };
  }, [close, open]);

  return (
    <div
      className={`fixed inset-0 z-[80] ${open ? "pointer-events-auto" : "pointer-events-none"}`}
      aria-hidden={!open}
      inert={!open}
    >
      <button
        type="button"
        onClick={close}
        tabIndex={open ? 0 : -1}
        aria-label="Close cart"
        className={`absolute inset-0 bg-black/40 transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0"}`}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-drawer-title"
        className={`bg-surface shadow-modal absolute inset-y-0 right-0 flex w-[90vw] sm:max-w-md flex-col transition-transform duration-300 ease-out ${open ? "translate-x-0" : "translate-x-full"
          }`}      >
        <header className="border-border flex h-18 shrink-0 items-center justify-between border-b px-5">
          <h2 id="cart-drawer-title" className="font-display text-2xl">
            Your bag
          </h2>
          <button
            ref={closeButton}
            type="button"
            onClick={close}
            aria-label="Close cart"
            className="center hover:bg-muted size-11 rounded-full"
          >
            <X aria-hidden className="size-5" />
          </button>
        </header>
        {!hydrated ? (
          <div className="flex-1 animate-pulse p-5">
            <div className="bg-muted h-24 rounded-xl" />
          </div>
        ) : empty ? (
          <div className="center flex-1 flex-col px-8 text-center">
            <span className="bg-muted center size-20 rounded-full">
              <ShoppingBag
                aria-hidden
                className="text-muted-foreground size-8"
              />
            </span>
            <h3 className="font-display mt-5 text-2xl">Your bag is empty</h3>
            <p className="text-muted-foreground mt-2 text-sm">
              Discover something handcrafted for someone special.
            </p>
            <Link
              href="/products"
              onClick={close}
              className="button-base bg-foreground text-background mt-6 rounded-full"
            >
              Explore products
            </Link>
          </div>
        ) : (
          <>
            <div className="divide-border flex-1 divide-y overflow-y-auto px-5">
              {items.map((item) => (
                <CartLineItem
                  key={getCartItemKey(item)}
                  item={item}
                  compact
                  onNavigate={close}
                />
              ))}
            </div>
            <CartSummary drawer onNavigate={close} />
          </>
        )}
      </aside>
    </div>
  );
}

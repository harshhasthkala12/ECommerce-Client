"use client";

import { ListFilter, ShoppingBag } from "lucide-react";
import Link from "next/link";
import toast from "react-hot-toast";

import {
  addItem,
  cartReducer,
  createCartItem,
  getDefaultCartVariant,
  selectCartState,
} from "@/features/cart";
import { writeCartStorage } from "@/features/cart/store/cart-storage";
import { setActiveModal } from "@/features/ui";
import { useAppDispatch, useAppSelector } from "@/hooks/redux";
import type { Product } from "@/types";
import {
  ANALYTICS_CURRENCY,
  cartItemToAnalyticsItem,
  trackEcommerceEvent,
} from "@/lib/analytics";

export function ProductCardCartButton({ product }: { product: Product }) {
  const dispatch = useAppDispatch();
  const cart = useAppSelector(selectCartState);
  const cartItem = createCartItem(product);

  if (
    product.isAvailable &&
    product.variants.length > 0 &&
    getDefaultCartVariant(product)
  ) {
    return (
      <Link
        href={`/products/${product.slug}`}
        aria-label={`Choose options for ${product.name}`}
        className="button-base border-border text-foreground hover:bg-muted size-11 shrink-0 border bg-transparent px-0 sm:w-auto sm:px-3"
      >
        <ListFilter aria-hidden className="size-4" />
        <span className="sr-only sm:not-sr-only">Options</span>
      </Link>
    );
  }

  const addToCart = () => {
    if (!cartItem) {
      if (process.env.NODE_ENV === "development")
        console.debug(
          "[cart] Product-card Add stopped: cart-item validation rejected the product.",
          { product },
        );
      return;
    }

    try {
      writeCartStorage(cartReducer(cart, addItem(cartItem)).items);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Your bag could not be saved.",
      );
      return;
    }
    dispatch(addItem(cartItem));
    trackEcommerceEvent("add_to_cart", {
      currency: ANALYTICS_CURRENCY,
      value: cartItem.product.price * cartItem.quantity,
      items: [cartItemToAnalyticsItem(cartItem)],
    });
    toast.success(`${product.name} added to your bag`);
    dispatch(setActiveModal("cart"));
  };

  return (
    <button
      type="button"
      onClick={addToCart}
      disabled={!cartItem}
      aria-label={
        cartItem
          ? `Add ${product.name} to cart`
          : `${product.name} is unavailable`
      }
      className="button-base border-border text-foreground hover:bg-muted size-11 shrink-0 border bg-transparent px-0 sm:w-auto sm:px-3"
    >
      <ShoppingBag aria-hidden className="size-4" />
      <span className="sr-only sm:not-sr-only">
        {cartItem ? "Add" : "Unavailable"}
      </span>
    </button>
  );
}

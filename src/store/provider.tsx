"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Provider } from "react-redux";
import toast from "react-hot-toast";
import { hydrateCart } from "@/features/cart/store/cart-slice";
import {
  readCartStorage,
  writeCartStorage,
} from "@/features/cart/store/cart-storage";
import { clearProductCustomization } from "@/features/products";

import { makeStore, type AppStore } from "./store";

interface StoreProviderProps {
  children: ReactNode;
}

/** Creates one store per mounted App Router client boundary. */
export function StoreProvider({ children }: StoreProviderProps) {
  const [store] = useState<AppStore>(makeStore);

  useEffect(() => {
    store.dispatch(hydrateCart(readCartStorage()));
    let previous = store.getState().cart.items;
    return store.subscribe(() => {
      const cart = store.getState().cart;
      if (!cart.hydrated || cart.items === previous) return;
      const remaining = new Set(cart.items.map((item) => item.productId));
      for (const item of previous)
        if (!remaining.has(item.productId))
          clearProductCustomization(item.productId);
      previous = cart.items;
      try {
        writeCartStorage(cart.items);
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : "Your bag could not be saved.",
          { id: "cart-storage" },
        );
      }
    });
  }, [store]);

  return <Provider store={store}>{children}</Provider>;
}

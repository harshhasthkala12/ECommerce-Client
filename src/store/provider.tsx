"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Provider } from "react-redux";
import toast from "react-hot-toast";
import { hydrateCart } from "@/features/cart/store/cart-slice";
import {
  readCartStorage,
  writeCartStorage,
  CART_STORAGE_KEY,
} from "@/features/cart/store/cart-storage";
import { clearProductCustomization } from "@/features/products";
import {
  hydratePayment,
  selectPaymentRecovery,
} from "@/features/payment/store/payment.slice";
import {
  clearPaymentRecovery,
  readPaymentRecovery,
  writePaymentRecovery,
} from "@/features/payment/store/payment-recovery.storage";

import { makeStore, type AppStore } from "./store";

interface StoreProviderProps {
  children: ReactNode;
}

/** Creates one store per mounted App Router client boundary. */
export function StoreProvider({ children }: StoreProviderProps) {
  const [store] = useState<AppStore>(makeStore);

  useEffect(() => {
    store.dispatch(hydrateCart(readCartStorage()));
    store.dispatch(hydratePayment(readPaymentRecovery()));
    let previous = store.getState().cart.items;
    let previousPayment = JSON.stringify(
      selectPaymentRecovery(store.getState()),
    );
    const save = (items: typeof previous) => {
      try {
        writeCartStorage(items);
        return true;
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : "Your bag could not be saved.",
          { id: "cart-storage" },
        );
        return false;
      }
    };
    // Write the migrated envelope immediately, even if the user never edits the cart.
    save(previous);
    const unsubscribe = store.subscribe(() => {
      const cart = store.getState().cart;
      if (cart.hydrated && cart.items !== previous) {
        if (save(cart.items)) {
          const remaining = new Set(cart.items.map((item) => item.productId));
          for (const item of previous)
            if (!remaining.has(item.productId))
              clearProductCustomization(item.productId);
        }
        previous = cart.items;
      }
      const payment = selectPaymentRecovery(store.getState());
      const serializedPayment = JSON.stringify(payment);
      if (serializedPayment === previousPayment) return;
      try {
        if (payment) writePaymentRecovery(payment);
        else clearPaymentRecovery();
      } catch {
        toast.error("Payment recovery details could not be saved.", {
          id: "payment-storage",
        });
      }
      previousPayment = serializedPayment;
    });
    const onStorage = (event: StorageEvent) => {
      if (
        event.storageArea === window.localStorage &&
        (event.key === CART_STORAGE_KEY || event.key === null)
      )
        store.dispatch(hydrateCart(readCartStorage()));
    };
    window.addEventListener("storage", onStorage);
    return () => {
      unsubscribe();
      window.removeEventListener("storage", onStorage);
    };
  }, [store]);

  return <Provider store={store}>{children}</Provider>;
}

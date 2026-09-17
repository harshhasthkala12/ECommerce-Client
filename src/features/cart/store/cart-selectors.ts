import { createSelector } from "@reduxjs/toolkit";
import type { RootState } from "@/store";
import { getCartItemKey } from "./cart-slice";
import { getCartItemPrice } from "./cart-item";

export const selectCartState = (state: RootState) => state.cart;
export const selectCartItems = (state: RootState) => state.cart.items;
export const selectCartHydrated = (state: RootState) => state.cart.hydrated;
export const selectCartItemCount = createSelector(selectCartItems, (items) =>
  items.reduce((total, item) => total + item.quantity, 0),
);
export const selectCartSubtotal = createSelector(
  selectCartItems,
  (items) =>
    items.reduce(
      (total, item) =>
        total + Math.round(getCartItemPrice(item) * 100) * item.quantity,
      0,
    ) / 100,
);
export const selectCartSavings = () => 0;
export const selectCartIsEmpty = createSelector(
  selectCartItems,
  (items) => items.length === 0,
);
export const selectCartItemById = (key: string) => (state: RootState) =>
  state.cart.items.find((item) => getCartItemKey(item) === key);
export const selectCartItemQuantity =
  (productId: string, variantSku?: string) => (state: RootState) =>
    state.cart.items.reduce(
      (quantity, item) =>
        item.productId === productId && item.variantSku === variantSku
          ? quantity + item.quantity
          : quantity,
      0,
    );
export const selectCartTotal = selectCartSubtotal;

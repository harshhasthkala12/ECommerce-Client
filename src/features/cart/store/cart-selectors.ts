import { createSelector } from "@reduxjs/toolkit";
import type { RootState } from "@/store";
import { getCartItemKey } from "./cart-slice";

export const selectCartState = (state: RootState) => state.cart;
export const selectCartItems = (state: RootState) => state.cart.items;
export const selectCartHydrated = (state: RootState) => state.cart.hydrated;
export const selectCartItemCount = createSelector(selectCartItems, (items) =>
  items.reduce((total, item) => total + item.quantity, 0),
);
export const selectCartSubtotal = createSelector(selectCartItems, (items) =>
  items.reduce((total, item) => total + (item.selectedVariant?.price ?? item.product.price) * item.quantity, 0),
);
export const selectCartSavings = createSelector(selectCartItems, (items) =>
  items.reduce((total, item) => {
    const price = item.selectedVariant?.price ?? item.product.price;
    const compare = item.selectedVariant?.compareAtPrice ?? item.product.compareAtPrice;
    return total + (compare && compare > price ? (compare - price) * item.quantity : 0);
  }, 0),
);
export const selectCartIsEmpty = createSelector(selectCartItems, (items) => items.length === 0);
export const selectCartItemById = (key: string) => (state: RootState) =>
  state.cart.items.find((item) => getCartItemKey(item) === key);
export const selectCartItemQuantity = (productId: string, variantSku?: string) => (state: RootState) =>
  state.cart.items.find((item) => getCartItemKey(item) === getCartItemKey({ productId, variantSku }))?.quantity ?? 0;
export const selectCartTotal = selectCartSubtotal;

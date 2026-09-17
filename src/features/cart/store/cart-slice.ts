import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import type { CartItem } from "@/types";

export const CART_MAX_QUANTITY = 100;

export interface CartState {
  items: CartItem[];
  hydrated: boolean;
}

const initialState: CartState = { items: [], hydrated: false };

export const getCartItemKey = (
  item: Pick<CartItem, "productId" | "variantSku">,
) => `${item.productId}::${item.variantSku ?? ""}`;

const clampQuantity = (quantity: number) =>
  Math.min(CART_MAX_QUANTITY, Math.max(1, Math.trunc(quantity)));

const cartSlice = createSlice({
  name: "cart",
  initialState,
  reducers: {
    addItem(state, action: PayloadAction<CartItem>) {
      const key = getCartItemKey(action.payload);
      const existing = state.items.find((item) => getCartItemKey(item) === key);
      if (existing) {
        existing.quantity = clampQuantity(
          existing.quantity + action.payload.quantity,
        );
        existing.product = action.payload.product;
        existing.selectedVariant = action.payload.selectedVariant;
        existing.customization = action.payload.customization;
      } else {
        state.items.push({
          ...action.payload,
          quantity: clampQuantity(action.payload.quantity),
        });
      }
    },
    removeItem(state, action: PayloadAction<string>) {
      state.items = state.items.filter(
        (item) => getCartItemKey(item) !== action.payload,
      );
    },
    replaceCustomizationImage(
      state,
      action: PayloadAction<{ key: string; source: string; url: string }>,
    ) {
      const item = state.items.find(
        (entry) => getCartItemKey(entry) === action.payload.key,
      );
      if (item?.customization?.images) {
        item.customization.images = item.customization.images.map((source) =>
          source === action.payload.source ? action.payload.url : source,
        );
      }
    },
    updateQuantity(
      state,
      action: PayloadAction<{ key: string; quantity: number }>,
    ) {
      const item = state.items.find(
        (entry) => getCartItemKey(entry) === action.payload.key,
      );
      if (!item) return;
      if (
        !Number.isFinite(action.payload.quantity) ||
        action.payload.quantity < 1
      ) {
        state.items = state.items.filter(
          (entry) => getCartItemKey(entry) !== action.payload.key,
        );
      } else item.quantity = clampQuantity(action.payload.quantity);
    },
    incrementQuantity(state, action: PayloadAction<string>) {
      const item = state.items.find(
        (entry) => getCartItemKey(entry) === action.payload,
      );
      if (item) item.quantity = clampQuantity(item.quantity + 1);
    },
    decrementQuantity(state, action: PayloadAction<string>) {
      const item = state.items.find(
        (entry) => getCartItemKey(entry) === action.payload,
      );
      if (!item) return;
      if (item.quantity === 1)
        state.items = state.items.filter(
          (entry) => getCartItemKey(entry) !== action.payload,
        );
      else item.quantity -= 1;
    },
    clearCart(state) {
      state.items = [];
    },
    completeCheckout(state, action: PayloadAction<CartItem[]>) {
      const ordered = new Map(
        action.payload.map((item) => [getCartItemKey(item), item]),
      );
      state.items = state.items.filter((item) => {
        const submitted = ordered.get(getCartItemKey(item));
        if (!submitted) return true;
        const current = item.customization ?? {};
        const custom = submitted.customization ?? {};
        if (
          current.text !== custom.text ||
          current.spotifyLink !== custom.spotifyLink ||
          JSON.stringify(current.images ?? []) !==
            JSON.stringify(custom.images ?? [])
        )
          return true;
        item.quantity -= submitted.quantity;
        return item.quantity > 0;
      });
    },
    hydrateCart(state, action: PayloadAction<CartItem[]>) {
      state.items = action.payload;
      state.hydrated = true;
    },
    setCart(state, action: PayloadAction<CartItem[]>) {
      state.items = action.payload;
    },
  },
});

export const {
  addItem,
  clearCart,
  completeCheckout,
  decrementQuantity,
  hydrateCart,
  incrementQuantity,
  removeItem,
  replaceCustomizationImage,
  setCart,
  updateQuantity,
} = cartSlice.actions;
export const cartReducer = cartSlice.reducer;

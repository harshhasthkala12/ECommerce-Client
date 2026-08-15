import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import type { RootState } from "@/store";

export interface WishlistState {
  productIds: string[];
}

const initialState: WishlistState = { productIds: [] };

const wishlistSlice = createSlice({
  name: "wishlist",
  initialState,
  reducers: {
    setWishlistProductIds(state, action: PayloadAction<string[]>) {
      state.productIds = action.payload;
    },
    clearWishlist(state) {
      state.productIds = [];
    },
  },
});

export const { clearWishlist, setWishlistProductIds } = wishlistSlice.actions;
export const wishlistReducer = wishlistSlice.reducer;

export const selectWishlistState = (state: RootState) => state.wishlist;
export const selectWishlistProductIds = (state: RootState) =>
  state.wishlist.productIds;

import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import type { RootState } from "@/store";
import { resetAuth, setAuthStatus } from "@/features/auth/store/auth-slice";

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
    toggleWishlistProduct(state, action: PayloadAction<string>) {
      const index = state.productIds.indexOf(action.payload);
      if (index === -1) state.productIds.push(action.payload);
      else state.productIds.splice(index, 1);
    },
    clearWishlist(state) {
      state.productIds = [];
    },
  },
  extraReducers: (builder) => {
    builder.addCase(setAuthStatus, (state, action) => {
      if (action.payload !== "authenticated") state.productIds = [];
    });
    builder.addCase(resetAuth, () => initialState);
  },
});

export const { clearWishlist, setWishlistProductIds, toggleWishlistProduct } =
  wishlistSlice.actions;
export const wishlistReducer = wishlistSlice.reducer;

export const selectWishlistState = (state: RootState) => state.wishlist;
export const selectWishlistProductIds = (state: RootState) =>
  state.wishlist.productIds;

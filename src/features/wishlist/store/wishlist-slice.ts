import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import type { RootState } from "@/store";
import type { Product } from "@/types";
import {
  resetAuth,
  setAuthStatus,
  setAuthenticatedUser,
} from "@/features/auth/store/auth-slice";
import { wishlistService } from "@/services/wishlist/wishlist.service";

export interface WishlistState {
  productIds: string[];
  products: Product[];
  status: "idle" | "loading" | "ready" | "saving" | "error";
  error: string | null;
  requestId: string | null;
  ownerUid: string | null;
}
const initialState: WishlistState = {
  productIds: [],
  products: [],
  status: "idle",
  error: null,
  requestId: null,
  ownerUid: null,
};

// Serialize full-list responses so an older GET/add cannot overwrite a newer remove.
const canRequest = (
  _: unknown,
  { getState }: { getState: () => RootState },
) => {
  const { auth, wishlist } = getState();
  return (
    auth.status === "authenticated" &&
    wishlist.status !== "loading" &&
    wishlist.status !== "saving"
  );
};
const serializeError = (error: unknown) => ({
  message:
    error instanceof Error ? error.message : "Your wishlist request failed.",
  status:
    typeof error === "object" && error && "status" in error
      ? (error.status as number)
      : undefined,
});
export const loadWishlist = createAsyncThunk<
  Product[],
  void,
  { state: RootState }
>("wishlist/load", () => wishlistService.get(), {
  condition: canRequest,
  serializeError,
});
export const changeWishlist = createAsyncThunk<
  Product[],
  { productId: string; saved: boolean },
  { state: RootState }
>(
  "wishlist/change",
  ({ productId, saved }) =>
    saved ? wishlistService.remove(productId) : wishlistService.add(productId),
  {
    condition: (arg, api) =>
      api.getState().wishlist.status === "ready" && canRequest(arg, api),
    serializeError,
  },
);

const wishlistSlice = createSlice({
  name: "wishlist",
  initialState,
  reducers: { clearWishlist: () => initialState },
  extraReducers: (builder) => {
    builder.addCase(setAuthStatus, (state, action) =>
      action.payload !== "authenticated" ? initialState : state,
    );
    builder.addCase(resetAuth, () => initialState);
    builder.addCase(setAuthenticatedUser, (state, action) => {
      if (state.ownerUid !== action.payload.uid)
        return { ...initialState, ownerUid: action.payload.uid };
    });
    for (const thunk of [loadWishlist, changeWishlist]) {
      builder.addCase(thunk.pending, (state, action) => {
        state.status = thunk === loadWishlist ? "loading" : "saving";
        state.error = null;
        state.requestId = action.meta.requestId;
      });
      builder.addCase(thunk.fulfilled, (state, action) => {
        if (state.requestId !== action.meta.requestId) return;
        state.products = action.payload;
        state.productIds = action.payload.map((product) => product._id);
        state.status = "ready";
        state.requestId = null;
      });
      builder.addCase(thunk.rejected, (state, action) => {
        if (state.requestId !== action.meta.requestId) return;
        state.error =
          action.error.message ?? "Your wishlist could not be updated.";
        state.status = thunk === loadWishlist ? "error" : "ready";
        state.requestId = null;
      });
    }
  },
});
export const { clearWishlist } = wishlistSlice.actions;
export const wishlistReducer = wishlistSlice.reducer;
export const selectWishlistState = (state: RootState) => state.wishlist;
export const selectWishlistProductIds = (state: RootState) =>
  state.wishlist.productIds;

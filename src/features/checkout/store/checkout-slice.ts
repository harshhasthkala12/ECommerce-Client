import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import type { RootState } from "@/store";

export interface CheckoutAddressDraft {
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface CheckoutDraftState {
  email: string;
  shippingAddress: CheckoutAddressDraft | null;
  deliveryOptionId: string | null;
  paymentMethodId: string | null;
  notes: string;
}

const initialState: CheckoutDraftState = {
  email: "",
  shippingAddress: null,
  deliveryOptionId: null,
  paymentMethodId: null,
  notes: "",
};

const checkoutSlice = createSlice({
  name: "checkoutDraft",
  initialState,
  reducers: {
    updateCheckoutDraft(
      state,
      action: PayloadAction<Partial<CheckoutDraftState>>,
    ) {
      Object.assign(state, action.payload);
    },
    clearCheckoutDraft() {
      return initialState;
    },
  },
});

export const { clearCheckoutDraft, updateCheckoutDraft } =
  checkoutSlice.actions;
export const checkoutDraftReducer = checkoutSlice.reducer;

export const selectCheckoutDraft = (state: RootState) => state.checkoutDraft;

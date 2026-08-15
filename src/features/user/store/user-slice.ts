import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import type { RootState } from "@/store";

export type Currency = "INR" | "USD";

export interface UserPreferencesState {
  currency: Currency;
  language: string;
  marketingEmails: boolean;
  reducedMotion: boolean;
}

const initialState: UserPreferencesState = {
  currency: "INR",
  language: "en",
  marketingEmails: false,
  reducedMotion: false,
};

const userSlice = createSlice({
  name: "preferences",
  initialState,
  reducers: {
    updateUserPreferences(
      state,
      action: PayloadAction<Partial<UserPreferencesState>>,
    ) {
      Object.assign(state, action.payload);
    },
    resetUserPreferences() {
      return initialState;
    },
  },
});

export const { resetUserPreferences, updateUserPreferences } =
  userSlice.actions;
export const userPreferencesReducer = userSlice.reducer;

export const selectUserPreferences = (state: RootState) => state.preferences;

import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import type { RootState } from "@/store";

export type AuthStatus = "idle" | "authenticated" | "unauthenticated";

export interface AuthState {
  status: AuthStatus;
}

const initialState: AuthState = { status: "idle" };

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setAuthStatus(state, action: PayloadAction<AuthStatus>) {
      state.status = action.payload;
    },
    resetAuth() {
      return initialState;
    },
  },
});

export const { resetAuth, setAuthStatus } = authSlice.actions;
export const authReducer = authSlice.reducer;

export const selectAuthState = (state: RootState) => state.auth;
export const selectAuthStatus = (state: RootState) => state.auth.status;

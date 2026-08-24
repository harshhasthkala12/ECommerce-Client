import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import type { RootState } from "@/store";

export type AuthStatus = "idle" | "authenticated" | "unauthenticated";

export interface AuthUser {
  uid: string;
  fullName: string;
  phoneNumber: string;
}

export interface AuthState {
  status: AuthStatus;
  user: AuthUser | null;
}

const initialState: AuthState = { status: "idle", user: null };

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setAuthStatus(state, action: PayloadAction<AuthStatus>) {
      state.status = action.payload;
      if (action.payload !== "authenticated") state.user = null;
    },
    setAuthenticatedUser(state, action: PayloadAction<AuthUser>) {
      state.status = "authenticated";
      state.user = action.payload;
    },
    resetAuth() {
      return initialState;
    },
  },
});

export const { resetAuth, setAuthenticatedUser, setAuthStatus } =
  authSlice.actions;
export const authReducer = authSlice.reducer;

export const selectAuthState = (state: RootState) => state.auth;
export const selectAuthStatus = (state: RootState) => state.auth.status;
export const selectAuthUser = (state: RootState) => state.auth.user;

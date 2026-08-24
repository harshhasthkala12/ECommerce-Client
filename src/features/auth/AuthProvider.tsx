"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  type ReactNode,
} from "react";
import {
  onIdTokenChanged,
  signInWithPhoneNumber,
  signOut,
  updateProfile,
  type ConfirmationResult,
  type RecaptchaVerifier,
} from "firebase/auth";
import { useAppDispatch, useAppSelector } from "@/hooks";
import { getFirebaseAuth } from "@/lib/firebase/auth";
import {
  clearStoredAuthProfile,
  enableLocalAuthPersistence,
  readStoredAuthProfile,
  writeStoredAuthProfile,
} from "@/lib/firebase/persistence";
import {
  selectAuthState,
  setAuthenticatedUser,
  setAuthStatus,
  type AuthUser,
} from "./store/auth-slice";

interface AuthContextValue {
  isAuthenticated: boolean;
  loading: boolean;
  user: AuthUser | null;
  login: (
    fullName: string,
    phoneNumber: string,
    verifier: RecaptchaVerifier,
  ) => Promise<ConfirmationResult>;
  verifyOtp: (
    confirmation: ConfirmationResult,
    otp: string,
    fullName: string,
    phoneNumber: string,
  ) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const authState = useAppSelector(selectAuthState);

  useEffect(() => {
    let auth;
    try {
      auth = getFirebaseAuth();
    } catch {
      dispatch(setAuthStatus("unauthenticated"));
      return;
    }
    let unsubscribe: () => void = () => undefined;
    let active = true;

    void enableLocalAuthPersistence(auth)
      .catch(() => undefined)
      .then(() => {
        if (!active) return;
        unsubscribe = onIdTokenChanged(auth, (firebaseUser) => {
          if (!firebaseUser) {
            dispatch(setAuthStatus("unauthenticated"));
            return;
          }

          const stored = readStoredAuthProfile();
          dispatch(
            setAuthenticatedUser({
              uid: firebaseUser.uid,
              fullName:
                stored?.uid === firebaseUser.uid
                  ? stored.fullName
                  : (firebaseUser.displayName ?? ""),
              phoneNumber:
                firebaseUser.phoneNumber ??
                (stored?.uid === firebaseUser.uid ? stored.phoneNumber : ""),
            }),
          );
        });
      });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [dispatch]);

  const login = useCallback(
    async (
      _fullName: string,
      phoneNumber: string,
      verifier: RecaptchaVerifier,
    ) => {
      const auth = getFirebaseAuth();
      await enableLocalAuthPersistence(auth);
      return signInWithPhoneNumber(auth, phoneNumber, verifier);
    },
    [],
  );

  const verifyOtp = useCallback(
    async (
      confirmation: ConfirmationResult,
      otp: string,
      fullName: string,
      phoneNumber: string,
    ) => {
      const credential = await confirmation.confirm(otp);
      if (credential.user.displayName !== fullName) {
        await updateProfile(credential.user, { displayName: fullName });
      }
      writeStoredAuthProfile({
        uid: credential.user.uid,
        fullName,
        phoneNumber,
      });
      await credential.user.getIdToken(true);
      dispatch(
        setAuthenticatedUser({
          uid: credential.user.uid,
          fullName,
          phoneNumber,
        }),
      );
    },
    [dispatch],
  );

  const logout = useCallback(async () => {
    await signOut(getFirebaseAuth());
    clearStoredAuthProfile();
    dispatch(setAuthStatus("unauthenticated"));
  }, [dispatch]);

  const value = useMemo<AuthContextValue>(
    () => ({
      isAuthenticated: authState.status === "authenticated",
      loading: authState.status === "idle",
      user: authState.user,
      login,
      verifyOtp,
      logout,
    }),
    [authState, login, logout, verifyOtp],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider.");
  return context;
}

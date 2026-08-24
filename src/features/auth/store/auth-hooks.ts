"use client";

import { useAppSelector } from "@/hooks";

import {
  selectAuthState,
  selectAuthStatus,
  selectAuthUser,
} from "./auth-slice";

export const useAuthState = () => useAppSelector(selectAuthState);
export const useAuthStatus = () => useAppSelector(selectAuthStatus);
export const useAuthUser = () => useAppSelector(selectAuthUser);

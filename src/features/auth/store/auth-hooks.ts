"use client";

import { useAppSelector } from "@/hooks";

import { selectAuthState, selectAuthStatus } from "./auth-slice";

export const useAuthState = () => useAppSelector(selectAuthState);
export const useAuthStatus = () => useAppSelector(selectAuthStatus);

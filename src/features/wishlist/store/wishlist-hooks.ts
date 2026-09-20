"use client";

import { useAppSelector } from "@/hooks";
import { useCallback } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { useAuth } from "@/features/auth/AuthProvider";
import { wishlistLoginUrl } from "../wishlist-login";

import {
  selectWishlistProductIds,
  selectWishlistState,
} from "./wishlist-slice";

export const useWishlistState = () => useAppSelector(selectWishlistState);
export const useWishlistProductIds = () =>
  useAppSelector(selectWishlistProductIds);

export function useWishlistError() {
  const router = useRouter();
  const { logout } = useAuth();
  return useCallback(
    async (error: unknown, productId?: string) => {
      if (
        typeof error === "object" &&
        error &&
        "name" in error &&
        error.name === "ConditionError"
      )
        return;
      const message =
        error instanceof Error
          ? error.message
          : typeof error === "object" && error && "message" in error
            ? String(error.message)
            : "Your wishlist could not be updated. Please try again.";
      toast.error(message);
      if (
        typeof error === "object" &&
        error &&
        "status" in error &&
        error.status === 401
      ) {
        const loginUrl = wishlistLoginUrl(productId);
        try {
          await logout();
        } catch {
          toast.error("Please sign in again to access your wishlist.");
        }
        router.push(loginUrl);
      }
    },
    [logout, router],
  );
}

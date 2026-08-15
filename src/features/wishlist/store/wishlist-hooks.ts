"use client";

import { useAppSelector } from "@/hooks";

import {
  selectWishlistProductIds,
  selectWishlistState,
} from "./wishlist-slice";

export const useWishlistState = () => useAppSelector(selectWishlistState);
export const useWishlistProductIds = () =>
  useAppSelector(selectWishlistProductIds);

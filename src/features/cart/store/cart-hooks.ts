"use client";
import { useAppSelector } from "@/hooks";
import { selectCartItems, selectCartState } from "./cart-selectors";
export const useCartState = () => useAppSelector(selectCartState);
export const useCartItems = () => useAppSelector(selectCartItems);

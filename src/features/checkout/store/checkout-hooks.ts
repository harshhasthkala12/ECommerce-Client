"use client";

import { useAppSelector } from "@/hooks";

import { selectCheckoutDraft } from "./checkout-slice";

export const useCheckoutDraft = () => useAppSelector(selectCheckoutDraft);

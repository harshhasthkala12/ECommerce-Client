"use client";

import { useAppSelector } from "@/hooks";

import { selectUserPreferences } from "./user-slice";

export const useUserPreferences = () => useAppSelector(selectUserPreferences);

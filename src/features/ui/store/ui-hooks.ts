"use client";

import { useAppSelector } from "@/hooks";

import {
  selectActiveModal,
  selectIsSidebarOpen,
  selectNotifications,
  selectTheme,
  selectUiState,
} from "./ui-slice";

export const useUiState = () => useAppSelector(selectUiState);
export const useTheme = () => useAppSelector(selectTheme);
export const useIsSidebarOpen = () => useAppSelector(selectIsSidebarOpen);
export const useActiveModal = () => useAppSelector(selectActiveModal);
export const useNotifications = () => useAppSelector(selectNotifications);

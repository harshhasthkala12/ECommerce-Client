import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import type { RootState } from "@/store";

export interface UiState {
  theme: "light" | "dark" | "system";
  isSidebarOpen: boolean;
  activeModal: string | null;
  notifications: ClientNotification[];
}

export interface ClientNotification {
  id: string;
  message: string;
  variant: "info" | "success" | "warning" | "error";
}

const initialState: UiState = {
  theme: "system",
  isSidebarOpen: false,
  activeModal: null,
  notifications: [],
};

const uiSlice = createSlice({
  name: "ui",
  initialState,
  reducers: {
    setTheme(state, action: PayloadAction<UiState["theme"]>) {
      state.theme = action.payload;
    },
    setSidebarOpen(state, action: PayloadAction<boolean>) {
      state.isSidebarOpen = action.payload;
    },
    setActiveModal(state, action: PayloadAction<string | null>) {
      state.activeModal = action.payload;
    },
    addNotification(state, action: PayloadAction<ClientNotification>) {
      state.notifications.push(action.payload);
    },
    removeNotification(state, action: PayloadAction<string>) {
      state.notifications = state.notifications.filter(
        (notification) => notification.id !== action.payload,
      );
    },
    clearNotifications(state) {
      state.notifications = [];
    },
    resetUi() {
      return initialState;
    },
  },
});

export const {
  addNotification,
  clearNotifications,
  removeNotification,
  resetUi,
  setActiveModal,
  setSidebarOpen,
  setTheme,
} = uiSlice.actions;
export const uiReducer = uiSlice.reducer;

export const selectUiState = (state: RootState) => state.ui;
export const selectTheme = (state: RootState) => state.ui.theme;
export const selectIsSidebarOpen = (state: RootState) => state.ui.isSidebarOpen;
export const selectActiveModal = (state: RootState) => state.ui.activeModal;
export const selectNotifications = (state: RootState) => state.ui.notifications;

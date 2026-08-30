"use client";

import { create } from "zustand";

/** Ephemeral cart UI state (drawer open/closed) — never persisted. */
interface CartUiState {
  drawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
}

export const useCartUiStore = create<CartUiState>()((set) => ({
  drawerOpen: false,
  openDrawer: () => set({ drawerOpen: true }),
  closeDrawer: () => set({ drawerOpen: false }),
}));

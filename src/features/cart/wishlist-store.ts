"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

interface WishlistState {
  productIds: string[];
  toggle: (productId: string) => void;
  has: (productId: string) => boolean;
  /** Used by the account sync after merging guest and server lists. */
  replaceAll: (productIds: string[]) => void;
  clear: () => void;
}

export const useWishlistStore = create<WishlistState>()(
  persist(
    (set, get) => ({
      productIds: [],
      toggle: (productId) =>
        set((state) => ({
          productIds: state.productIds.includes(productId)
            ? state.productIds.filter((id) => id !== productId)
            : [...state.productIds, productId],
        })),
      has: (productId) => get().productIds.includes(productId),
      replaceAll: (productIds) => set({ productIds: [...new Set(productIds)] }),
      clear: () => set({ productIds: [] }),
    }),
    {
      name: "jala-wishlist",
      storage: createJSONStorage(() => {
        try {
          window.localStorage.getItem("__probe__");
          return window.localStorage;
        } catch {
          const memory = new Map<string, string>();
          return {
            getItem: (k: string) => memory.get(k) ?? null,
            setItem: (k: string, v: string) => void memory.set(k, v),
            removeItem: (k: string) => void memory.delete(k),
          };
        }
      }),
    },
  ),
);

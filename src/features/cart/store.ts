"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { CartItem } from "./types";
import { MAX_QTY_PER_LINE } from "./merge";

/**
 * Guest-first cart (BRIEF §7.1): localStorage-backed, zero auth. Survives private-mode
 * or full storage without crashing — the safeStorage wrapper swallows access errors,
 * falling back to in-memory state for the session.
 */

function safeStorage(): Storage {
  const memory = new Map<string, string>();
  const fallback: Storage = {
    get length() {
      return memory.size;
    },
    clear: () => memory.clear(),
    getItem: (k) => memory.get(k) ?? null,
    key: (i) => [...memory.keys()][i] ?? null,
    removeItem: (k) => void memory.delete(k),
    setItem: (k, v) => void memory.set(k, v),
  };
  try {
    const probe = "__jala_probe__";
    window.localStorage.setItem(probe, "1");
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    return fallback;
  }
}


interface CartState {
  items: CartItem[];
  addItem: (item: Omit<CartItem, "quantity">, quantity?: number) => void;
  removeItem: (variantId: string) => void;
  setQuantity: (variantId: string, quantity: number) => void;
  replaceAll: (items: CartItem[]) => void;
  clear: () => void;
}

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      addItem: (item, quantity = 1) =>
        set((state) => {
          const existing = state.items.find(
            (i) => i.variantId === item.variantId,
          );
          if (existing) {
            return {
              items: state.items.map((i) =>
                i.variantId === item.variantId
                  ? {
                      ...i,
                      ...item,
                      quantity: Math.min(
                        MAX_QTY_PER_LINE,
                        i.quantity + quantity,
                      ),
                    }
                  : i,
              ),
            };
          }
          return {
            items: [
              ...state.items,
              { ...item, quantity: Math.min(MAX_QTY_PER_LINE, quantity) },
            ],
          };
        }),
      removeItem: (variantId) =>
        set((state) => ({
          items: state.items.filter((i) => i.variantId !== variantId),
        })),
      setQuantity: (variantId, quantity) =>
        set((state) => ({
          items:
            quantity <= 0
              ? state.items.filter((i) => i.variantId !== variantId)
              : state.items.map((i) =>
                  i.variantId === variantId
                    ? { ...i, quantity: Math.min(MAX_QTY_PER_LINE, quantity) }
                    : i,
                ),
        })),
      replaceAll: (items) => set({ items }),
      clear: () => set({ items: [] }),
    }),
    {
      name: "jala-cart",
      storage: createJSONStorage(safeStorage),
    },
  ),
);

export function useCartCount(): number {
  return useCartStore((s) => s.items.reduce((sum, i) => sum + i.quantity, 0));
}

export function useCartSubtotal(): number {
  return useCartStore((s) =>
    s.items.reduce((sum, i) => sum + i.unitPriceEgp * i.quantity, 0),
  );
}

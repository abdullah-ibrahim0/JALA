import type { CartItem } from "./types";

/** Same cap the store enforces on add; also repairs carts inflated by the old sync bug. */
export const MAX_QTY_PER_LINE = 20;

const cap = (q: number) => Math.max(1, Math.min(MAX_QTY_PER_LINE, Math.floor(q) || 1));

/**
 * Cart merge (BRIEF §7.1): local ∪ server, no duplicate lines, nothing lost.
 *
 * `mode: "sum"` is for the FIRST sync of a login on this device: a guest basket meets
 * the saved cart, so shared lines add up. Every later sync must use `"max"`: by then
 * local is a mirror of the server, and summing again doubled every line on each page
 * load (a cart reached 67,802,764 items ≈ 2^26).
 */
export function mergeCarts(
  local: readonly CartItem[],
  server: readonly CartItem[],
  mode: "sum" | "max" = "sum",
): CartItem[] {
  const merged = new Map<string, CartItem>();
  for (const item of server) {
    merged.set(item.variantId, { ...item, quantity: cap(item.quantity) });
  }
  for (const item of local) {
    const existing = merged.get(item.variantId);
    const quantity = existing
      ? mode === "sum"
        ? existing.quantity + item.quantity
        : Math.max(existing.quantity, item.quantity)
      : item.quantity;
    // Local snapshot wins for display fields (it is newer).
    merged.set(item.variantId, { ...item, quantity: cap(quantity) });
  }
  return [...merged.values()];
}

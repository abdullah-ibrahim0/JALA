import type { CartItem } from "./types";

/**
 * Cart merge on login (BRIEF §7.1): local ∪ server, quantities SUMMED for lines both
 * sides hold, no duplicate lines, nothing lost in either direction. Pure and tested —
 * this is the classic silent data-loss bug.
 */
export function mergeCarts(
  local: readonly CartItem[],
  server: readonly CartItem[],
): CartItem[] {
  const merged = new Map<string, CartItem>();
  for (const item of server) {
    merged.set(item.variantId, { ...item });
  }
  for (const item of local) {
    const existing = merged.get(item.variantId);
    if (existing) {
      merged.set(item.variantId, {
        // Local snapshot wins for display fields (it is newer), quantities sum.
        ...item,
        quantity: existing.quantity + item.quantity,
      });
    } else {
      merged.set(item.variantId, { ...item });
    }
  }
  return [...merged.values()];
}

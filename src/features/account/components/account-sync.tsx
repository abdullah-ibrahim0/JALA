"use client";

import { useEffect } from "react";
import { mergeCarts } from "@/features/cart/merge";
import { mergeWishlists } from "../merge-wishlist";
import { useCartStore } from "@/features/cart/store";
import { useWishlistStore } from "@/features/cart/wishlist-store";
import {
  fetchServerCart,
  fetchServerWishlist,
  writeServerCart,
  writeServerWishlist,
} from "../api/sync-client";

const SYNCED_KEY = "jala-cart-synced-user";
function readSyncedUser(): string | null {
  try { return localStorage.getItem(SYNCED_KEY); } catch { return null; }
}
function writeSyncedUser(id: string): void {
  try { localStorage.setItem(SYNCED_KEY, id); } catch {}
}
/** Called on sign-out so the next login sums the guest basket in again. */
export function forgetCartSync(): void {
  try { localStorage.removeItem(SYNCED_KEY); } catch {}
}

/** How long to coalesce rapid changes before writing to the database. */
const WRITE_DEBOUNCE_MS = 800;

/**
 * Keeps a signed-in shopper's cart and wishlist on the server; does nothing at all
 * for guests, who stay on localStorage exactly as before.
 *
 * Order matters here, and getting it wrong is silent data loss:
 *
 *  1. Pull and merge BEFORE subscribing to changes. The local stores rehydrate from
 *     localStorage before this mounts, so pushing local state up first would
 *     overwrite a saved cart with whatever this device happened to hold.
 *  2. Carts merge by summing quantities (`mergeCarts`, tested); wishlists are a set
 *     union — a heart is a boolean, so union never loses one.
 *
 * Deliberately holds no React state. An earlier version tracked "have I synced this
 * user" in `useState` and reset it from a second effect, which is the cascading-render
 * pattern the lint rule rejects. Everything here lives in the effect's own closure and
 * is torn down when `userId` changes, so signing out and back in re-runs it cleanly.
 *
 * Clearing on sign-out is NOT here — it belongs to the sign-out action, which knows
 * the user actually asked to leave. Doing it reactively would wipe a guest's basket
 * any time this rendered without a session.
 */
export function AccountSync({ userId }: { userId: string | null }) {
  useEffect(() => {
    if (!userId) return;

    let cancelled = false;
    let cartTimer: ReturnType<typeof setTimeout> | undefined;
    let wishTimer: ReturnType<typeof setTimeout> | undefined;
    let unsubscribeCart = () => {};
    let unsubscribeWishlist = () => {};

    void (async () => {
      try {
        const [serverCart, serverWishlist] = await Promise.all([
          fetchServerCart(),
          fetchServerWishlist(),
        ]);
        if (cancelled) return;

        // Sum only on the first sync of this login on this device; afterwards local
        // already mirrors the server and summing would double every line.
        const firstSync = readSyncedUser() !== userId;
        const cart = mergeCarts(
          useCartStore.getState().items,
          serverCart,
          firstSync ? "sum" : "max",
        );
        const wishlist = mergeWishlists(
          useWishlistStore.getState().productIds,
          serverWishlist,
        );

        useCartStore.getState().replaceAll(cart);
        useWishlistStore.getState().replaceAll(wishlist);

        await Promise.all([
          writeServerCart(cart),
          writeServerWishlist(wishlist),
        ]);
        if (cancelled) return;
        writeSyncedUser(userId);

        // Only now is it safe to mirror local changes upward. Separate timers so a
        // cart edit can't cancel a pending wishlist write.
        unsubscribeCart = useCartStore.subscribe((state, previous) => {
          if (state.items === previous.items) return;
          clearTimeout(cartTimer);
          const items = state.items;
          cartTimer = setTimeout(() => {
            void writeServerCart(items).catch(() => {});
          }, WRITE_DEBOUNCE_MS);
        });

        unsubscribeWishlist = useWishlistStore.subscribe((state, previous) => {
          if (state.productIds === previous.productIds) return;
          clearTimeout(wishTimer);
          const ids = state.productIds;
          wishTimer = setTimeout(() => {
            void writeServerWishlist(ids).catch(() => {});
          }, WRITE_DEBOUNCE_MS);
        });
      } catch {
        // Offline, or RLS refused: stay local-only. Nothing is lost and the next
        // mount retries. Never clear local state on a failed sync.
      }
    })();

    return () => {
      cancelled = true;
      clearTimeout(cartTimer);
      clearTimeout(wishTimer);
      unsubscribeCart();
      unsubscribeWishlist();
    };
  }, [userId]);

  return null;
}

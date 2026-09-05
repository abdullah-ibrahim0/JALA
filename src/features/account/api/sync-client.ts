"use client";

import { z } from "zod";
import { createClient } from "@/shared/lib/supabase/client";
import type { CartItem } from "@/features/cart/types";

/**
 * Reads and writes the signed-in shopper's cart and wishlist.
 *
 * RLS (`own_cart`, `own_saved`) scopes every statement to the caller, so none of
 * these functions takes a user id — passing one would be a lie about who is in
 * control. Guests never reach this module; their state lives in localStorage.
 *
 * Every read is zod-parsed: `carts.items` is jsonb, so the database will happily
 * hand back whatever shape was last written, including from an older release.
 */

const cartItem = z.object({
  variantId: z.string(),
  productSlug: z.string(),
  nameEn: z.string(),
  nameAr: z.string().nullable(),
  brandName: z.string(),
  variantLabelEn: z.string(),
  variantLabelAr: z.string().nullable(),
  imagePath: z.string().nullable(),
  unitPriceEgp: z.number(),
  quantity: z.number().int().positive(),
});

export async function fetchServerCart(): Promise<CartItem[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("carts")
    .select("items")
    .maybeSingle();
  if (error || !data) return [];
  // A row written by an older shape is dropped item-by-item, never fatally.
  const parsed = z.array(cartItem).safeParse(data.items);
  if (parsed.success) return parsed.data;
  return Array.isArray(data.items)
    ? data.items.flatMap((raw) => {
        const one = cartItem.safeParse(raw);
        return one.success ? [one.data] : [];
      })
    : [];
}

export async function writeServerCart(items: CartItem[]): Promise<void> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  await supabase
    .from("carts")
    .upsert({ user_id: user.id, items, updated_at: new Date().toISOString() });
}

export async function fetchServerWishlist(): Promise<string[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("saved_items")
    .select("product_id");
  if (error || !data) return [];
  return data
    .map((row) => (row as { product_id?: unknown }).product_id)
    .filter((id): id is string => typeof id === "string");
}

/**
 * Reconciles the whole list rather than replaying toggles, so a tab that missed an
 * update can't leave the two sides disagreeing. Inserts are chunked and tolerant:
 * one product id that no longer exists must not lose the rest of the list.
 */
export async function writeServerWishlist(productIds: string[]): Promise<void> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const wanted = new Set(productIds);
  const current = new Set(await fetchServerWishlist());

  const toAdd = [...wanted].filter((id) => !current.has(id));
  const toRemove = [...current].filter((id) => !wanted.has(id));

  if (toRemove.length > 0) {
    await supabase
      .from("saved_items")
      .delete()
      .eq("user_id", user.id)
      .in("product_id", toRemove);
  }
  if (toAdd.length > 0) {
    const rows = toAdd.map((product_id) => ({ user_id: user.id, product_id }));
    const { error } = await supabase
      .from("saved_items")
      .upsert(rows, { onConflict: "user_id,product_id", ignoreDuplicates: true });
    // A dead product id fails the foreign key for the whole batch — fall back to
    // one row at a time so the survivors still save.
    if (error) {
      for (const row of rows) {
        await supabase
          .from("saved_items")
          .upsert([row], {
            onConflict: "user_id,product_id",
            ignoreDuplicates: true,
          });
      }
    }
  }
}

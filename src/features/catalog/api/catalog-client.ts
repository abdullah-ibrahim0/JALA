"use client";

import { z } from "zod";
import { createClient } from "@/shared/lib/supabase/client";
import { displayBrandName, UNBRANDED_SLUG } from "../house-brand";

/**
 * Browser-side catalog reads for client-only state (wishlist ids live in
 * localStorage). Minimal card shape, zod-parsed at the boundary.
 */
const cardRow = z.object({
  id: z.string(),
  slug: z.string(),
  name_en: z.string(),
  name_ar: z.string().nullable(),
  brand: z
    .object({
      slug: z.string(),
      name_en: z.string(),
      name_ar: z.string().nullable(),
    })
    .nullable(),
  variants: z.array(
    z.object({
      id: z.string(),
      label_en: z.string(),
      label_ar: z.string().nullable(),
      price_egp: z.number(),
      stock_qty: z.number(),
      is_default: z.boolean(),
      active: z.boolean(),
    }),
  ),
  images: z.array(z.object({ path: z.string(), sort_order: z.number() })),
});

export interface WishlistCard {
  id: string;
  slug: string;
  nameEn: string;
  nameAr: string | null;
  brandNameEn: string;
  brandNameAr: string | null;
  priceEgp: number;
  inStock: boolean;
  imagePath: string | null;
  /** Default sellable variant, so the wishlist can add straight to the cart. */
  variantId: string | null;
  variantLabelEn: string | null;
  variantLabelAr: string | null;
}

export async function getWishlistCards(ids: string[]): Promise<WishlistCard[]> {
  if (ids.length === 0) return [];
  const supabase = createClient();
  const { data, error } = await supabase
    .from("products")
    .select(
      "id, slug, name_en, name_ar, brand:brands (slug, name_en, name_ar), variants:product_variants (id, label_en, label_ar, price_egp, stock_qty, is_default, active), images:product_images (path, sort_order)",
    )
    .in("id", ids)
    .eq("active", true);
  if (error) throw new Error(`wishlist: ${error.message}`);
  return z
    .array(cardRow)
    .parse(data)
    .map((row) => {
      const variants = row.variants.filter((v) => v.active);
      const primary = variants.find((v) => v.is_default) ?? variants[0] ?? null;
      const sellable =
        variants.find((v) => v.is_default && v.stock_qty > 0) ??
        variants.find((v) => v.stock_qty > 0) ??
        null;
      const image = [...row.images].sort(
        (a, b) => a.sort_order - b.sort_order,
      )[0];
      return {
        id: row.id,
        slug: row.slug,
        nameEn: row.name_en,
        nameAr: row.name_ar,
        // "" for the un-branded bucket, and for a brand row this reader can't see —
        // the card then shows no brand line instead of failing the whole list.
        brandNameEn:
          displayBrandName(row.brand?.slug ?? UNBRANDED_SLUG, row.brand?.name_en) ??
          "",
        brandNameAr:
          displayBrandName(row.brand?.slug ?? UNBRANDED_SLUG, row.brand?.name_ar) ??
          "",
        priceEgp: primary?.price_egp ?? 0,
        inStock: variants.some((v) => v.stock_qty > 0),
        imagePath: image?.path ?? null,
        // Prefer a variant that can actually be bought over the flagged default.
        variantId: sellable?.id ?? null,
        variantLabelEn: sellable?.label_en ?? null,
        variantLabelAr: sellable?.label_ar ?? null,
      };
    });
}

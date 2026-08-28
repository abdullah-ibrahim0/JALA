/** A cart line is a display snapshot; authoritative prices are recomputed server-side. */
export interface CartItem {
  variantId: string;
  productSlug: string;
  nameEn: string;
  nameAr: string | null;
  brandName: string;
  variantLabelEn: string;
  variantLabelAr: string | null;
  imagePath: string | null;
  unitPriceEgp: number;
  quantity: number;
}

/** Shape stored in the server `carts` table for logged-in sync. */
export interface ServerCartLine {
  variantId: string;
  quantity: number;
}

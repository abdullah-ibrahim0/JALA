import type { AdminProductInput } from "./api/catalog-admin";

/**
 * Blank product/variant shapes. Kept OUT of the client component on purpose: a server
 * page calling a function exported from a "use client" module throws at runtime
 * ("attempted to call … from the server") — it builds fine and only fails in production.
 */
export const emptyVariant = (
  sortOrder: number,
  isDefault: boolean,
): AdminProductInput["variants"][number] => ({
  labelEn: isDefault ? "Standard" : "",
  labelAr: null,
  shadeHex: null,
  priceEgp: 0,
  compareAtPriceEgp: null,
  stockQty: 0,
  isDefault,
  active: true,
  sortOrder,
});

export const emptyProduct = (): AdminProductInput => ({
  slug: "",
  brandId: "",
  categoryId: "",
  nameEn: "",
  nameAr: null,
  shortDescEn: null,
  shortDescAr: null,
  longDescEn: null,
  longDescAr: null,
  howToUseEn: null,
  howToUseAr: null,
  ingredientsEn: null,
  ingredientsAr: null,
  skinConcerns: [],
  searchAliases: [],
  featured: false,
  bestSeller: false,
  active: false,
  variants: [emptyVariant(0, true)],
  images: [],
});

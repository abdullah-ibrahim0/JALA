import type {
  EffectivePrice,
  Promotion as PricingPromotion,
} from "@/shared/lib/pricing";

/** Domain types — camelCase, mapped from DB rows at the api/ boundary (BRIEF §14.2). */

export interface Brand {
  id: string;
  slug: string;
  nameEn: string;
  nameAr: string | null;
  logoPath: string | null;
  featured: boolean;
  /** Live products carried, used to rank brands when none are featured yet. */
  productCount: number;
}

export interface Category {
  id: string;
  slug: string;
  nameEn: string;
  nameAr: string | null;
  imagePath: string | null;
  parentId: string | null;
  productCount: number;
  /** Owner-controlled: does this department get a tile on the homepage grid? */
  showOnHomepage: boolean;
}

export interface ProductVariant {
  id: string;
  labelEn: string;
  labelAr: string | null;
  shadeHex: string | null;
  priceEgp: number;
  compareAtPriceEgp: number | null;
  stockQty: number;
  isDefault: boolean;
}

export interface ProductImage {
  path: string;
  variantId: string | null;
  altEn: string | null;
  altAr: string | null;
}

export interface Product {
  id: string;
  slug: string;
  brandId: string;
  categoryId: string;
  nameEn: string;
  nameAr: string | null;
  shortDescEn: string | null;
  shortDescAr: string | null;
  longDescEn: string | null;
  longDescAr: string | null;
  howToUseEn: string | null;
  howToUseAr: string | null;
  ingredientsEn: string | null;
  ingredientsAr: string | null;
  skinConcerns: string[];
  bestSeller: boolean;
  featured: boolean;
  createdAt: string;
  brand: Pick<Brand, "id" | "slug" | "nameEn" | "nameAr">;
  variants: ProductVariant[];
  images: ProductImage[];
}

/** What a product card needs — product + resolved pricing. */
export interface ProductCardData {
  product: Product;
  price: EffectivePrice;
  /** true when variants have differing prices → "From LE 65" */
  isFromPrice: boolean;
  /** created within the NEW window (computed at the data boundary, not in render) */
  isNew: boolean;
}

export type Promotion = PricingPromotion & {
  badgeEn: string | null;
  badgeAr: string | null;
};

export interface Settings {
  storeNameEn: string;
  storeNameAr: string;
  whatsappNumber: string | null;
  consultationPhone: string | null;
  instapayHandle: string | null;
  walletNumbers: string[];
  freeShippingThresholdEgp: number | null;
  codFeeEgp: number;
  announcementEn: string | null;
  announcementAr: string | null;
  homepageSections: { key: string; enabled: boolean; sort_order: number }[];
  /** Owner-controlled hero video (admin → Homepage). */
  heroMedia: {
    mode: "default" | "custom" | "none";
    videoPath: string | null;
    posterPath: string | null;
  };
}

export interface ShippingZone {
  id: string;
  slug: string;
  nameEn: string;
  nameAr: string;
  feeEgp: number;
  codFeeEgp: number;
  etaDaysMin: number;
  etaDaysMax: number;
}

export const SKIN_CONCERNS = [
  "acne",
  "pigmentation",
  "dryness",
  "aging",
  "sensitivity",
  "oiliness",
] as const;
export type SkinConcern = (typeof SKIN_CONCERNS)[number];

import { z } from "zod";
import { createClient } from "@/shared/lib/supabase/server";
import {
  computeEffectivePrice,
  lowestEffectivePrice,
} from "@/shared/lib/pricing";
import { shippedProductImages } from "./images";
import type {
  Brand,
  Category,
  Product,
  ProductCardData,
  Promotion,
  Settings,
  ShippingZone,
} from "../types";

/**
 * Catalog data access — the ONLY module that queries Supabase for catalog data
 * (BRIEF §14.2). Server-side (RSC). Every response is zod-parsed at the boundary.
 */

const variantRow = z.object({
  id: z.string(),
  label_en: z.string(),
  label_ar: z.string().nullable(),
  shade_hex: z.string().nullable(),
  price_egp: z.number(),
  compare_at_price_egp: z.number().nullable(),
  stock_qty: z.number(),
  is_default: z.boolean(),
  active: z.boolean(),
  sort_order: z.number(),
});

const imageRow = z.object({
  path: z.string(),
  variant_id: z.string().nullable(),
  alt_en: z.string().nullable(),
  alt_ar: z.string().nullable(),
  sort_order: z.number(),
});

const productRow = z.object({
  id: z.string(),
  slug: z.string(),
  brand_id: z.string(),
  category_id: z.string(),
  name_en: z.string(),
  name_ar: z.string().nullable(),
  short_desc_en: z.string().nullable(),
  short_desc_ar: z.string().nullable(),
  long_desc_en: z.string().nullable().optional(),
  long_desc_ar: z.string().nullable().optional(),
  how_to_use_en: z.string().nullable().optional(),
  how_to_use_ar: z.string().nullable().optional(),
  ingredients_en: z.string().nullable().optional(),
  ingredients_ar: z.string().nullable().optional(),
  skin_concerns: z.array(z.string()),
  best_seller: z.boolean(),
  featured: z.boolean(),
  created_at: z.string(),
  brand: z.object({
    id: z.string(),
    slug: z.string(),
    name_en: z.string(),
    name_ar: z.string().nullable(),
  }),
  variants: z.array(variantRow),
  images: z.array(imageRow),
});
type ProductRow = z.infer<typeof productRow>;

const PRODUCT_SELECT = `
  id, slug, brand_id, category_id, name_en, name_ar, short_desc_en, short_desc_ar,
  long_desc_en, long_desc_ar, how_to_use_en, how_to_use_ar, ingredients_en, ingredients_ar,
  skin_concerns, best_seller, featured, created_at,
  brand:brands (id, slug, name_en, name_ar),
  variants:product_variants (id, label_en, label_ar, shade_hex, price_egp, compare_at_price_egp, stock_qty, is_default, active, sort_order),
  images:product_images (path, variant_id, alt_en, alt_ar, sort_order)
`;

function mapProduct(row: ProductRow): Product {
  const variants = row.variants
    .filter((v) => v.active)
    .sort((a, b) => a.sort_order - b.sort_order || (b.is_default ? 1 : -1))
    .map((v) => ({
      id: v.id,
      labelEn: v.label_en,
      labelAr: v.label_ar,
      shadeHex: v.shade_hex,
      priceEgp: v.price_egp,
      compareAtPriceEgp: v.compare_at_price_egp,
      stockQty: v.stock_qty,
      isDefault: v.is_default,
    }));

  // Locally shipped official packshots (asset pipeline, DECISIONS D-010) come first.
  // The seeded placeholder row is dropped once a shipped image exists; any other
  // storage path is an admin upload and is always kept.
  const shipped = shippedProductImages(row.slug).map((entry) => ({
    path: entry.path,
    variantId: entry.variantLabel
      ? (variants.find((v) => v.labelEn === entry.variantLabel)?.id ?? null)
      : null,
    altEn: row.name_en,
    altAr: row.name_ar,
  }));
  const seedPlaceholder = `products/${row.slug}/1.webp`;
  const uploaded = row.images
    .sort((a, b) => a.sort_order - b.sort_order)
    .filter((i) => !(shipped.length > 0 && i.path === seedPlaceholder))
    .map((i) => ({
      path: i.path,
      variantId: i.variant_id,
      altEn: i.alt_en,
      altAr: i.alt_ar,
    }));

  return {
    id: row.id,
    slug: row.slug,
    brandId: row.brand_id,
    categoryId: row.category_id,
    nameEn: row.name_en,
    nameAr: row.name_ar,
    shortDescEn: row.short_desc_en,
    shortDescAr: row.short_desc_ar,
    longDescEn: row.long_desc_en ?? null,
    longDescAr: row.long_desc_ar ?? null,
    howToUseEn: row.how_to_use_en ?? null,
    howToUseAr: row.how_to_use_ar ?? null,
    ingredientsEn: row.ingredients_en ?? null,
    ingredientsAr: row.ingredients_ar ?? null,
    skinConcerns: row.skin_concerns,
    bestSeller: row.best_seller,
    featured: row.featured,
    createdAt: row.created_at,
    brand: {
      id: row.brand.id,
      slug: row.brand.slug,
      nameEn: row.brand.name_en,
      nameAr: row.brand.name_ar,
    },
    variants,
    images: [...shipped, ...uploaded],
  };
}

const promotionRow = z.object({
  id: z.string(),
  type: z.enum(["percent", "fixed"]),
  value: z.number(),
  scope: z.enum(["all", "product", "brand", "category"]),
  target_id: z.string().nullable(),
  badge_en: z.string().nullable(),
  badge_ar: z.string().nullable(),
  starts_at: z.string().nullable(),
  ends_at: z.string().nullable(),
  active: z.boolean(),
});

export async function getActivePromotions(): Promise<Promotion[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("promotions")
    .select(
      "id, type, value, scope, target_id, badge_en, badge_ar, starts_at, ends_at, active",
    )
    .eq("active", true);
  if (error) throw new Error(`promotions: ${error.message}`);
  return z
    .array(promotionRow)
    .parse(data)
    .map((p) => ({
      id: p.id,
      type: p.type,
      value: p.value,
      scope: p.scope,
      targetId: p.target_id,
      startsAt: p.starts_at,
      endsAt: p.ends_at,
      active: p.active,
      badgeEn: p.badge_en,
      badgeAr: p.badge_ar,
    }));
}

const NEW_WINDOW_DAYS = 45;

export function toCardData(
  product: Product,
  promotions: Promotion[],
): ProductCardData | null {
  const priceable = {
    id: product.id,
    brandId: product.brandId,
    categoryId: product.categoryId,
  };
  const inStock = product.variants.filter((v) => v.stockQty > 0);
  const pool = inStock.length > 0 ? inStock : product.variants;
  const price = lowestEffectivePrice(pool, priceable, promotions);
  if (!price) return null;
  const prices = new Set(
    product.variants.map(
      (v) => computeEffectivePrice(v, priceable, promotions).finalEgp,
    ),
  );
  return {
    product,
    price,
    isFromPrice: prices.size > 1,
    isNew:
      Date.now() - new Date(product.createdAt).getTime() <
      NEW_WINDOW_DAYS * 24 * 60 * 60 * 1000,
  };
}

type ServerClient = Awaited<ReturnType<typeof createClient>>;

function productsSelect(supabase: ServerClient) {
  return supabase.from("products").select(PRODUCT_SELECT).eq("active", true);
}
type ProductsQuery = ReturnType<typeof productsSelect>;

async function fetchProducts(
  build: (q: ProductsQuery) => ProductsQuery,
  limit: number,
): Promise<Product[]> {
  const supabase = await createClient();
  const { data, error } = await build(productsSelect(supabase)).limit(limit);
  if (error) throw new Error(`products: ${error.message}`);
  return z.array(productRow).parse(data).map(mapProduct);
}

export async function getNewArrivals(limit = 8): Promise<Product[]> {
  return fetchProducts(
    (q) => q.order("created_at", { ascending: false }),
    limit,
  );
}

export async function getBestSellers(limit = 8): Promise<Product[]> {
  return fetchProducts((q) => q.eq("best_seller", true), limit);
}

export async function getFeaturedProducts(limit = 8): Promise<Product[]> {
  return fetchProducts((q) => q.eq("featured", true), limit);
}

export async function getProductsByCategory(
  categoryIds: string[],
  limit = 24,
): Promise<Product[]> {
  return fetchProducts((q) => q.in("category_id", categoryIds), limit);
}

export async function getProductsByBrand(
  brandId: string,
  limit = 48,
): Promise<Product[]> {
  return fetchProducts((q) => q.eq("brand_id", brandId), limit);
}

export async function getProductsByConcern(
  concern: string,
  limit = 24,
): Promise<Product[]> {
  return fetchProducts((q) => q.contains("skin_concerns", [concern]), limit);
}

export async function getAllProducts(limit = 48): Promise<Product[]> {
  return fetchProducts((q) => q, limit);
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select(PRODUCT_SELECT)
    .eq("slug", slug)
    .eq("active", true)
    .maybeSingle();
  if (error) throw new Error(`product ${slug}: ${error.message}`);
  if (!data) return null;
  return mapProduct(productRow.parse(data));
}

const brandRow = z.object({
  id: z.string(),
  slug: z.string(),
  name_en: z.string(),
  name_ar: z.string().nullable(),
  logo_path: z.string().nullable(),
  featured: z.boolean(),
});

export async function getBrands(): Promise<Brand[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("brands")
    .select("id, slug, name_en, name_ar, logo_path, featured")
    .eq("active", true)
    .order("sort_order");
  if (error) throw new Error(`brands: ${error.message}`);
  return z
    .array(brandRow)
    .parse(data)
    .map((b) => ({
      id: b.id,
      slug: b.slug,
      nameEn: b.name_en,
      nameAr: b.name_ar,
      logoPath: b.logo_path,
      featured: b.featured,
    }));
}

export async function getBrandBySlug(slug: string): Promise<Brand | null> {
  const brands = await getBrands();
  return brands.find((b) => b.slug === slug) ?? null;
}

const categoryRow = z.object({
  id: z.string(),
  slug: z.string(),
  name_en: z.string(),
  name_ar: z.string().nullable(),
  image_path: z.string().nullable(),
  parent_id: z.string().nullable(),
  products: z.array(z.object({ count: z.number() })),
});

export async function getCategories(): Promise<Category[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .select(
      "id, slug, name_en, name_ar, image_path, parent_id, products(count)",
    )
    .eq("active", true)
    .order("sort_order");
  if (error) throw new Error(`categories: ${error.message}`);
  return z
    .array(categoryRow)
    .parse(data)
    .map((c) => ({
      id: c.id,
      slug: c.slug,
      nameEn: c.name_en,
      nameAr: c.name_ar,
      imagePath: c.image_path,
      parentId: c.parent_id,
      productCount: c.products[0]?.count ?? 0,
    }));
}

const settingsRow = z.object({
  store_name_en: z.string(),
  store_name_ar: z.string(),
  whatsapp_number: z.string().nullable(),
  consultation_phone: z.string().nullable(),
  instapay_handle: z.string().nullable(),
  wallet_numbers: z.array(z.string()),
  free_shipping_threshold_egp: z.number().nullable(),
  cod_fee_egp: z.number(),
  announcement_en: z.string().nullable(),
  announcement_ar: z.string().nullable(),
  homepage_sections: z.array(
    z.object({
      key: z.string(),
      enabled: z.boolean(),
      sort_order: z.number(),
    }),
  ),
  hero_media: z
    .object({
      mode: z.enum(["default", "custom", "none"]).default("default"),
      videoPath: z.string().nullable().default(null),
      posterPath: z.string().nullable().default(null),
    })
    .catch({ mode: "default", videoPath: null, posterPath: null }),
});

export async function getSettings(): Promise<Settings> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("settings")
    .select(
      "store_name_en, store_name_ar, whatsapp_number, consultation_phone, instapay_handle, wallet_numbers, free_shipping_threshold_egp, cod_fee_egp, announcement_en, announcement_ar, homepage_sections, hero_media",
    )
    .single();
  if (error) throw new Error(`settings: ${error.message}`);
  const s = settingsRow.parse(data);
  return {
    storeNameEn: s.store_name_en,
    storeNameAr: s.store_name_ar,
    whatsappNumber: s.whatsapp_number,
    consultationPhone: s.consultation_phone,
    instapayHandle: s.instapay_handle,
    walletNumbers: s.wallet_numbers,
    freeShippingThresholdEgp: s.free_shipping_threshold_egp,
    codFeeEgp: s.cod_fee_egp,
    announcementEn: s.announcement_en,
    announcementAr: s.announcement_ar,
    homepageSections: s.homepage_sections,
    heroMedia: s.hero_media,
  };
}

const zoneRow = z.object({
  id: z.string(),
  slug: z.string(),
  name_en: z.string(),
  name_ar: z.string(),
  fee_egp: z.number(),
  cod_fee_egp: z.number(),
  eta_days_min: z.number(),
  eta_days_max: z.number(),
});

export async function getShippingZones(): Promise<ShippingZone[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("shipping_zones")
    .select(
      "id, slug, name_en, name_ar, fee_egp, cod_fee_egp, eta_days_min, eta_days_max",
    )
    .eq("active", true)
    .order("sort_order");
  if (error) throw new Error(`shipping_zones: ${error.message}`);
  return z
    .array(zoneRow)
    .parse(data)
    .map((zone) => ({
      id: zone.id,
      slug: zone.slug,
      nameEn: zone.name_en,
      nameAr: zone.name_ar,
      feeEgp: zone.fee_egp,
      codFeeEgp: zone.cod_fee_egp,
      etaDaysMin: zone.eta_days_min,
      etaDaysMax: zone.eta_days_max,
    }));
}

/** Public URL for a storage path in a public bucket. */
export function publicImageUrl(
  bucket: "product-images" | "brand-logos" | "site-media",
  path: string,
): string {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}`;
}

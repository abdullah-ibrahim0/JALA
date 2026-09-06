import { z } from "zod";
import { UNDEFINED_COLUMN } from "@/shared/lib/postgres-errors";
import { createClient } from "@/shared/lib/supabase/server";

/** Admin catalog reads — includes INACTIVE rows (staff RLS) and translation coverage. */

export interface AdminProductRow {
  id: string;
  slug: string;
  nameEn: string;
  nameAr: string | null;
  brandName: string;
  categoryName: string;
  active: boolean;
  featured: boolean;
  bestSeller: boolean;
  variantCount: number;
  totalStock: number;
  minPrice: number;
  imagePath: string | null;
  /** any customer-facing text field lacking Arabic (BRIEF §11.2 indicator) */
  missingArabic: boolean;
  updatedAt: string;
}

const productListRow = z.object({
  id: z.string(),
  slug: z.string(),
  name_en: z.string(),
  name_ar: z.string().nullable(),
  short_desc_en: z.string().nullable(),
  short_desc_ar: z.string().nullable(),
  active: z.boolean(),
  featured: z.boolean(),
  best_seller: z.boolean(),
  updated_at: z.string(),
  // Nullable: a brand or category row can be invisible to the reader while the
  // product is still listed. Requiring these threw during the RSC render and 500'd
  // the whole products page (React #441) the moment one brand was deactivated.
  brand: z.object({ name_en: z.string() }).nullable(),
  category: z.object({ name_en: z.string() }).nullable(),
  variants: z.array(
    z.object({
      price_egp: z.number(),
      stock_qty: z.number(),
      active: z.boolean(),
    }),
  ),
  images: z.array(z.object({ path: z.string(), sort_order: z.number() })),
});

export async function listAdminProducts(
  q?: string,
): Promise<AdminProductRow[]> {
  const supabase = await createClient();
  let query = supabase
    .from("products")
    .select(
      "id, slug, name_en, name_ar, short_desc_en, short_desc_ar, active, featured, best_seller, updated_at, brand:brands (name_en), category:categories (name_en), variants:product_variants (price_egp, stock_qty, active), images:product_images (path, sort_order)",
    )
    .order("updated_at", { ascending: false })
    .limit(500);
  if (q && q.trim()) {
    const term = q.trim().replace(/[%,]/g, "");
    query = query.or(`name_en.ilike.%${term}%,slug.ilike.%${term}%`);
  }
  const { data, error } = await query;
  if (error) throw new Error(`admin products: ${error.message}`);
  return z
    .array(productListRow)
    .parse(data)
    .map((r) => {
      const active = r.variants.filter((v) => v.active);
      return {
        id: r.id,
        slug: r.slug,
        nameEn: r.name_en,
        nameAr: r.name_ar,
        brandName: r.brand?.name_en ?? "—",
        categoryName: r.category?.name_en ?? "—",
        active: r.active,
        featured: r.featured,
        bestSeller: r.best_seller,
        variantCount: active.length,
        totalStock: active.reduce((s, v) => s + v.stock_qty, 0),
        minPrice: active.length
          ? Math.min(...active.map((v) => v.price_egp))
          : 0,
        imagePath:
          [...r.images].sort((a, b) => a.sort_order - b.sort_order)[0]?.path ??
          null,
        missingArabic: !r.short_desc_ar || r.short_desc_ar.trim() === "",
        updatedAt: r.updated_at,
      };
    });
}

export const adminVariantSchema = z.object({
  id: z.string().uuid().optional(),
  labelEn: z.string().trim().min(1),
  labelAr: z.string().trim().nullable(),
  shadeHex: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .nullable(),
  priceEgp: z.number().int().min(0),
  compareAtPriceEgp: z.number().int().positive().nullable(),
  stockQty: z.number().int().min(0),
  isDefault: z.boolean(),
  active: z.boolean(),
  sortOrder: z.number().int(),
});

export const adminImageSchema = z.object({
  id: z.string().uuid().optional(),
  path: z.string().min(1),
  variantId: z.string().uuid().nullable(),
  altEn: z.string().nullable(),
  altAr: z.string().nullable(),
  sortOrder: z.number().int(),
});

export const adminProductSchema = z.object({
  id: z.string().uuid().optional(),
  slug: z
    .string()
    .trim()
    .min(2)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "slug"),
  brandId: z.string().uuid(),
  categoryId: z.string().uuid(),
  nameEn: z.string().trim().min(1),
  nameAr: z.string().trim().nullable(),
  shortDescEn: z.string().trim().nullable(),
  shortDescAr: z.string().trim().nullable(),
  longDescEn: z.string().trim().nullable(),
  longDescAr: z.string().trim().nullable(),
  howToUseEn: z.string().trim().nullable(),
  howToUseAr: z.string().trim().nullable(),
  ingredientsEn: z.string().trim().nullable(),
  ingredientsAr: z.string().trim().nullable(),
  skinConcerns: z.array(z.string()),
  searchAliases: z.array(z.string()),
  featured: z.boolean(),
  bestSeller: z.boolean(),
  active: z.boolean(),
  variants: z.array(adminVariantSchema).min(1),
  images: z.array(adminImageSchema),
});
export type AdminProductInput = z.infer<typeof adminProductSchema>;

const productDetailRow = z.object({
  id: z.string(),
  slug: z.string(),
  brand_id: z.string(),
  category_id: z.string(),
  name_en: z.string(),
  name_ar: z.string().nullable(),
  short_desc_en: z.string().nullable(),
  short_desc_ar: z.string().nullable(),
  long_desc_en: z.string().nullable(),
  long_desc_ar: z.string().nullable(),
  how_to_use_en: z.string().nullable(),
  how_to_use_ar: z.string().nullable(),
  ingredients_en: z.string().nullable(),
  ingredients_ar: z.string().nullable(),
  skin_concerns: z.array(z.string()),
  search_aliases: z.array(z.string()),
  featured: z.boolean(),
  best_seller: z.boolean(),
  active: z.boolean(),
  variants: z.array(
    z.object({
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
    }),
  ),
  images: z.array(
    z.object({
      id: z.string(),
      path: z.string(),
      variant_id: z.string().nullable(),
      alt_en: z.string().nullable(),
      alt_ar: z.string().nullable(),
      sort_order: z.number(),
    }),
  ),
});

export async function getAdminProduct(
  id: string,
): Promise<AdminProductInput | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select(
      "id, slug, brand_id, category_id, name_en, name_ar, short_desc_en, short_desc_ar, long_desc_en, long_desc_ar, how_to_use_en, how_to_use_ar, ingredients_en, ingredients_ar, skin_concerns, search_aliases, featured, best_seller, active, variants:product_variants (id, label_en, label_ar, shade_hex, price_egp, compare_at_price_egp, stock_qty, is_default, active, sort_order), images:product_images (id, path, variant_id, alt_en, alt_ar, sort_order)",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`admin product: ${error.message}`);
  if (!data) return null;
  const r = productDetailRow.parse(data);
  return {
    id: r.id,
    slug: r.slug,
    brandId: r.brand_id,
    categoryId: r.category_id,
    nameEn: r.name_en,
    nameAr: r.name_ar,
    shortDescEn: r.short_desc_en,
    shortDescAr: r.short_desc_ar,
    longDescEn: r.long_desc_en,
    longDescAr: r.long_desc_ar,
    howToUseEn: r.how_to_use_en,
    howToUseAr: r.how_to_use_ar,
    ingredientsEn: r.ingredients_en,
    ingredientsAr: r.ingredients_ar,
    skinConcerns: r.skin_concerns,
    searchAliases: r.search_aliases,
    featured: r.featured,
    bestSeller: r.best_seller,
    active: r.active,
    variants: [...r.variants]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((v) => ({
        id: v.id,
        labelEn: v.label_en,
        labelAr: v.label_ar,
        shadeHex: v.shade_hex,
        priceEgp: v.price_egp,
        compareAtPriceEgp: v.compare_at_price_egp,
        stockQty: v.stock_qty,
        isDefault: v.is_default,
        active: v.active,
        sortOrder: v.sort_order,
      })),
    images: [...r.images]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((i) => ({
        id: i.id,
        path: i.path,
        variantId: i.variant_id,
        altEn: i.alt_en,
        altAr: i.alt_ar,
        sortOrder: i.sort_order,
      })),
  };
}

/** Product counts per brand/category without PostgREST aggregates (disabled on hosted projects). */
async function countProductsBy(
  column: "brand_id" | "category_id",
): Promise<Map<string, number>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select(column)
    .limit(5000);
  if (error) throw new Error(`product counts: ${error.message}`);
  const counts = new Map<string, number>();
  for (const row of z
    .array(z.record(z.string(), z.string().nullable()))
    .parse(data)) {
    const key = row[column];
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

/* ---------------- Brands ---------------- */

export const adminBrandSchema = z.object({
  id: z.string().uuid().optional(),
  slug: z
    .string()
    .trim()
    .min(2)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "slug"),
  nameEn: z.string().trim().min(1),
  nameAr: z.string().trim().nullable(),
  logoPath: z.string().nullable(),
  logoSourceUrl: z.string().nullable(),
  country: z.string().trim().nullable(),
  featured: z.boolean(),
  verified: z.boolean(),
  active: z.boolean(),
  sortOrder: z.number().int(),
  searchAliases: z.array(z.string()),
});
export type AdminBrandInput = z.infer<typeof adminBrandSchema>;

const brandRow = z.object({
  id: z.string(),
  slug: z.string(),
  name_en: z.string(),
  name_ar: z.string().nullable(),
  logo_path: z.string().nullable(),
  logo_source_url: z.string().nullable(),
  country: z.string().nullable(),
  featured: z.boolean(),
  verified: z.boolean(),
  active: z.boolean(),
  sort_order: z.number(),
  search_aliases: z.array(z.string()),
});

export type AdminBrandRow = AdminBrandInput & {
  id: string;
  productCount: number;
};

export async function listAdminBrands(): Promise<AdminBrandRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("brands")
    .select(
      "id, slug, name_en, name_ar, logo_path, logo_source_url, country, featured, verified, active, sort_order, search_aliases",
    )
    .order("sort_order")
    .order("name_en");
  if (error) throw new Error(`admin brands: ${error.message}`);
  const counts = await countProductsBy("brand_id");
  return z
    .array(brandRow)
    .parse(data)
    .map((b) => ({
      id: b.id,
      slug: b.slug,
      nameEn: b.name_en,
      nameAr: b.name_ar,
      logoPath: b.logo_path,
      logoSourceUrl: b.logo_source_url,
      country: b.country,
      featured: b.featured,
      verified: b.verified,
      active: b.active,
      sortOrder: b.sort_order,
      searchAliases: b.search_aliases,
      productCount: counts.get(b.id) ?? 0,
    }));
}

/* ---------------- Categories ---------------- */

export const adminCategorySchema = z.object({
  id: z.string().uuid().optional(),
  slug: z
    .string()
    .trim()
    .min(2)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "slug"),
  parentId: z.string().uuid().nullable(),
  nameEn: z.string().trim().min(1),
  nameAr: z.string().trim().nullable(),
  imagePath: z.string().nullable(),
  active: z.boolean(),
  sortOrder: z.number().int(),
  /** Homepage grid tile. Only meaningful for top-level departments. */
  showOnHomepage: z.boolean(),
});
export type AdminCategoryInput = z.infer<typeof adminCategorySchema>;
export type AdminCategoryRow = AdminCategoryInput & {
  id: string;
  productCount: number;
};

const categoryRow = z.object({
  id: z.string(),
  slug: z.string(),
  parent_id: z.string().nullable(),
  name_en: z.string(),
  name_ar: z.string().nullable(),
  image_path: z.string().nullable(),
  active: z.boolean(),
  sort_order: z.number(),
  // Absent until supabase/homepage-curation.sql is applied.
  show_on_homepage: z.boolean().optional(),
});

const ADMIN_CATEGORY_COLUMNS =
  "id, slug, parent_id, name_en, name_ar, image_path, active, sort_order";

export async function listAdminCategories(): Promise<AdminCategoryRow[]> {
  const supabase = await createClient();
  const query = (withFlag: boolean) =>
    supabase
      .from("categories")
      .select(
        withFlag
          ? `${ADMIN_CATEGORY_COLUMNS}, show_on_homepage`
          : ADMIN_CATEGORY_COLUMNS,
      )
      .order("sort_order")
      .order("name_en");

  // Same graceful degradation as the storefront read — see getCategories().
  let result = await query(true);
  if (result.error?.code === UNDEFINED_COLUMN) result = await query(false);
  if (result.error) throw new Error(`admin categories: ${result.error.message}`);

  const counts = await countProductsBy("category_id");
  return z
    .array(categoryRow)
    .parse(result.data)
    .map((c) => ({
      id: c.id,
      slug: c.slug,
      parentId: c.parent_id,
      nameEn: c.name_en,
      nameAr: c.name_ar,
      imagePath: c.image_path,
      active: c.active,
      sortOrder: c.sort_order,
      showOnHomepage: c.show_on_homepage ?? false,
      productCount: counts.get(c.id) ?? 0,
    }));
}

/* ---------------- Bulk price/stock ---------------- */

export interface BulkVariantRow {
  variantId: string;
  productId: string;
  productNameEn: string;
  brandName: string;
  labelEn: string;
  priceEgp: number;
  compareAtPriceEgp: number | null;
  stockQty: number;
  active: boolean;
}

const bulkRow = z.object({
  id: z.string(),
  label_en: z.string(),
  price_egp: z.number(),
  compare_at_price_egp: z.number().nullable(),
  stock_qty: z.number(),
  active: z.boolean(),
  product: z.object({
    id: z.string(),
    name_en: z.string(),
    brand: z.object({ name_en: z.string() }).nullable(),
  }),
});

export async function listVariantsForBulk(
  q?: string,
): Promise<BulkVariantRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("product_variants")
    .select(
      "id, label_en, price_egp, compare_at_price_egp, stock_qty, active, product:products!inner (id, name_en, brand:brands (name_en))",
    )
    .limit(600);
  if (error) throw new Error(`bulk variants: ${error.message}`);
  const rows = z
    .array(bulkRow)
    .parse(data)
    .map((v) => ({
      variantId: v.id,
      productId: v.product.id,
      productNameEn: v.product.name_en,
      brandName: v.product.brand?.name_en ?? "—",
      labelEn: v.label_en,
      priceEgp: v.price_egp,
      compareAtPriceEgp: v.compare_at_price_egp,
      stockQty: v.stock_qty,
      active: v.active,
    }));
  rows.sort((a, b) => a.productNameEn.localeCompare(b.productNameEn));
  const term = q?.trim().toLowerCase();
  return term
    ? rows.filter(
        (r) =>
          r.productNameEn.toLowerCase().includes(term) ||
          r.brandName.toLowerCase().includes(term),
      )
    : rows;
}

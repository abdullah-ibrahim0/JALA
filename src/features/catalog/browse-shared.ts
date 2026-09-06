import { z } from "zod";
import { shippedProductImages } from "./api/images";
import { UNBRANDED_SLUG } from "./house-brand";
import type { Product } from "./types";

/** Filter state for the shop browser — serializable to/from the URL. */
export interface BrowseFilters {
  categories: string[]; // category slugs (parent or child)
  brands: string[]; // brand slugs
  concerns: string[];
  minPrice: number | null;
  maxPrice: number | null;
  inStock: boolean;
  sort: BrowseSort;
}
export const BROWSE_SORTS = [
  "new",
  "bestseller",
  "price_asc",
  "price_desc",
] as const;
export type BrowseSort = (typeof BROWSE_SORTS)[number];
export const PAGE_SIZE = 24;

export const emptyFilters = (): BrowseFilters => ({
  categories: [],
  brands: [],
  concerns: [],
  minPrice: null,
  maxPrice: null,
  inStock: false,
  sort: "new",
});

const list = (v: string | string[] | undefined) =>
  typeof v === "string" ? v.split(",").filter(Boolean) : [];
const num = (v: string | string[] | undefined) => {
  const n = typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
};

/** URL searchParams → filters (used by the SSR page and the client). */
export function parseBrowseParams(
  sp: Record<string, string | string[] | undefined>,
): BrowseFilters {
  const sort =
    typeof sp.sort === "string" &&
    (BROWSE_SORTS as readonly string[]).includes(sp.sort)
      ? (sp.sort as BrowseSort)
      : "new";
  return {
    categories: list(sp.cat),
    brands: list(sp.brand),
    concerns: list(sp.concern),
    minPrice: num(sp.min),
    maxPrice: num(sp.max),
    inStock: sp.stock === "1",
    sort,
  };
}

/** Filters → query string (empty string when everything is default). */
export function browseParamsToQuery(f: BrowseFilters): string {
  const p = new URLSearchParams();
  if (f.categories.length) p.set("cat", f.categories.join(","));
  if (f.brands.length) p.set("brand", f.brands.join(","));
  if (f.concerns.length) p.set("concern", f.concerns.join(","));
  if (f.minPrice != null) p.set("min", String(f.minPrice));
  if (f.maxPrice != null) p.set("max", String(f.maxPrice));
  if (f.inStock) p.set("stock", "1");
  if (f.sort !== "new") p.set("sort", f.sort);
  const s = p.toString();
  return s ? `?${s}` : "";
}

/** RPC argument object for browse_catalog. */
export function browseRpcArgs(f: BrowseFilters, offset: number) {
  return {
    p_category_slugs: f.categories.length ? f.categories : null,
    p_brand_slugs: f.brands.length ? f.brands : null,
    p_concerns: f.concerns.length ? f.concerns : null,
    p_min_price: f.minPrice,
    p_max_price: f.maxPrice,
    p_in_stock: f.inStock,
    p_sort: f.sort,
    p_limit: PAGE_SIZE,
    p_offset: offset,
  };
}

const browseVariant = z.object({
  id: z.string(),
  label_en: z.string(),
  label_ar: z.string().nullable(),
  shade_hex: z.string().nullable(),
  price_egp: z.number(),
  compare_at_price_egp: z.number().nullable(),
  stock_qty: z.number(),
  is_default: z.boolean(),
});
const browseRow = z.object({
  product: z.object({
    id: z.string(),
    slug: z.string(),
    brand_id: z.string(),
    category_id: z.string(),
    name_en: z.string(),
    name_ar: z.string().nullable(),
    short_desc_en: z.string().nullable(),
    short_desc_ar: z.string().nullable(),
    skin_concerns: z.array(z.string()),
    best_seller: z.boolean(),
    featured: z.boolean(),
    created_at: z.string(),
    // Nullable for the same reason as api/catalog.ts: an invisible brand row must
    // not fail the parse for the whole page of results.
    brand: z
      .object({
        id: z.string(),
        slug: z.string(),
        name_en: z.string(),
        name_ar: z.string().nullable(),
      })
      .nullable(),
    variants: z.array(browseVariant),
    images: z.array(
      z.object({
        path: z.string(),
        variant_id: z.string().nullable(),
        alt_en: z.string().nullable(),
        alt_ar: z.string().nullable(),
      }),
    ),
  }),
  total_count: z.number(),
});

export interface BrowsePage {
  products: Product[];
  total: number;
}

/** RPC rows → domain products (card-level fields; long-form copy stays on the PDP query). */
export function parseBrowseRows(data: unknown): BrowsePage {
  const rows = z.array(browseRow).parse(data);
  const products = rows.map(({ product: r }): Product => ({
    id: r.id,
    slug: r.slug,
    brandId: r.brand_id,
    categoryId: r.category_id,
    nameEn: r.name_en,
    nameAr: r.name_ar,
    shortDescEn: r.short_desc_en,
    shortDescAr: r.short_desc_ar,
    longDescEn: null,
    longDescAr: null,
    howToUseEn: null,
    howToUseAr: null,
    ingredientsEn: null,
    ingredientsAr: null,
    skinConcerns: r.skin_concerns,
    bestSeller: r.best_seller,
    featured: r.featured,
    createdAt: r.created_at,
    brand: {
      id: r.brand?.id ?? "",
      slug: r.brand?.slug ?? UNBRANDED_SLUG,
      nameEn: r.brand?.name_en ?? "",
      nameAr: r.brand?.name_ar ?? null,
    },
    variants: r.variants.map((v) => ({
      id: v.id,
      labelEn: v.label_en,
      labelAr: v.label_ar,
      shadeHex: v.shade_hex,
      priceEgp: v.price_egp,
      compareAtPriceEgp: v.compare_at_price_egp,
      stockQty: v.stock_qty,
      isDefault: v.is_default,
    })),
    // Locally shipped official packshots come first (same rule as api/catalog.ts).
    images: [
      ...shippedProductImages(r.slug).map((e) => ({
        path: e.path,
        variantId: null,
        altEn: r.name_en,
        altAr: r.name_ar,
      })),
      ...r.images.map((i) => ({
        path: i.path,
        variantId: i.variant_id,
        altEn: i.alt_en,
        altAr: i.alt_ar,
      })),
    ],
  }));
  return { products, total: rows[0]?.total_count ?? 0 };
}

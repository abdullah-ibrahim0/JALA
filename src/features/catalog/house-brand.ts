/**
 * The catalog import's catch-all brand bucket.
 *
 * Rows left in it are genuinely un-branded — multi-brand bundles, mini kits, a makeup
 * bag, a satin set. "Others" is an import artefact, not a brand a customer would ever
 * search for, so the storefront shows **no** brand line for these products instead of
 * a meaningless label, and never links them as a brand.
 *
 * Real brands that were mis-bucketed have been moved out
 * (`scripts/fix-others-brands.mjs` → `scripts/reconcile-catalog.mjs`); this guard
 * covers the residue, and keeps the label from reappearing if the bucket ever grows.
 *
 * Pure and dependency-free so both server components and client components can use it.
 */
/**
 * The slug every "this product has no usable brand" fallback uses. Data layers
 * substitute it when the `brands` embed comes back null — a brand row can be
 * invisible to the reader (RLS `public_read_active`) while the product is still
 * public, and one null embed used to fail the whole array parse and empty an entire
 * category page.
 */
export const UNBRANDED_SLUG = "others";

const UNBRANDED_BRAND_SLUGS = new Set([UNBRANDED_SLUG]);

/** true when this brand is a bucket, not a brand customers should see. */
export function isUnbrandedBrand(slug: string): boolean {
  return UNBRANDED_BRAND_SLUGS.has(slug);
}

/** The brand name to display, or null when the product should show no brand at all. */
export function displayBrandName<T>(slug: string, name: T): T | null {
  return isUnbrandedBrand(slug) ? null : name;
}

/**
 * Name-only fallback. The `search_catalog` RPC returns a product's `brand_name`
 * without a slug, so matching on the bucket's label is the only guard available
 * there until the RPC signature changes.
 */
const UNBRANDED_BRAND_NAMES = new Set(["others"]);

export function isUnbrandedBrandName(name: string): boolean {
  return UNBRANDED_BRAND_NAMES.has(name.trim().toLowerCase());
}

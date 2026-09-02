import type { Brand } from "./types";

/**
 * Which brands lead, out of 256.
 *
 * The homepage strip and the shop's brand facet both need a short, meaningful head
 * of the list. `brands.featured` is the owner's lever (Admin → Brands); until they
 * tick anything we fall back to depth of range, so the strip is never empty and never
 * arbitrary — a brand with 111 products in the store is a brand the store actually
 * carries.
 *
 * Pure and dependency-free — safe from server and client components alike.
 */

/** Logos on the homepage strip. Past this it reads as a directory, not a curation. */
export const HOMEPAGE_BRAND_LIMIT = 15;
/** "Most stocked" chips at the top of the brand directory. */
export const POPULAR_BRAND_LIMIT = 8;
/** Brands the shop's filter facet lists before you search. */
export const FACET_BRAND_LIMIT = 20;

/**
 * Generic over the brand shape so callers can carry extra fields through — the
 * directory attaches a pre-localized label, the shop facet a slug/label pair.
 */
type BrandLike = Pick<Brand, "nameEn" | "featured" | "productCount">;

const byDepth = (a: BrandLike, b: BrandLike) =>
  b.productCount - a.productCount || a.nameEn.localeCompare(b.nameEn);

/**
 * The owner's featured picks lead, then the deepest ranges fill the remaining slots.
 *
 * Filling matters: the demo seed flagged 9 K-beauty brands as featured, so a strip
 * that stopped at `featured` would drop SHEGLAM, Charlotte Tilbury and L'Oréal — the
 * three the store carries most of — in favour of a brand with 2 products. Both groups
 * sort by depth so the strongest logo always leads its group.
 *
 * Brands with nothing in stock are excluded outright: a logo that opens an empty brand
 * page is worse than one logo fewer.
 */
export function leadingBrands<T extends BrandLike>(
  brands: T[],
  limit: number,
): T[] {
  const stocked = brands.filter((b) => b.productCount > 0);
  const featured = stocked.filter((b) => b.featured).sort(byDepth);
  const rest = stocked.filter((b) => !b.featured).sort(byDepth);
  return [...featured, ...rest].slice(0, limit);
}

export function homepageBrands<T extends BrandLike>(brands: T[]): T[] {
  return leadingBrands(brands, HOMEPAGE_BRAND_LIMIT);
}

/**
 * Strictly the deepest ranges, ignoring `featured`. The directory labels this row
 * "Most stocked" and the shop facet is a finding aid — both have to be true to the
 * catalog rather than to a curation.
 */
export function popularBrands<T extends BrandLike>(
  brands: T[],
  limit = POPULAR_BRAND_LIMIT,
): T[] {
  return [...brands]
    .filter((b) => b.productCount > 0)
    .sort(byDepth)
    .slice(0, limit);
}

/**
 * A–Z buckets for the brands directory. Anything that doesn't start with a Latin
 * letter (digits, "e.l.f.", Arabic names) lands in a single trailing bucket so the
 * jump index stays 27 entries at most.
 */
export const OTHER_INITIAL = "#";

export function brandInitial(brand: Pick<Brand, "nameEn">): string {
  const first = brand.nameEn.trim().charAt(0).toUpperCase();
  return first >= "A" && first <= "Z" ? first : OTHER_INITIAL;
}

export interface BrandGroup<T> {
  initial: string;
  brands: T[];
}

/** Brands grouped by initial, alphabetical, with the catch-all bucket last. */
export function groupBrandsByInitial<T extends Pick<Brand, "nameEn">>(
  brands: T[],
): BrandGroup<T>[] {
  const groups = new Map<string, T[]>();
  for (const brand of [...brands].sort((a, b) =>
    a.nameEn.localeCompare(b.nameEn, "en", { sensitivity: "base" }),
  )) {
    const initial = brandInitial(brand);
    const bucket = groups.get(initial);
    if (bucket) bucket.push(brand);
    else groups.set(initial, [brand]);
  }
  return [...groups.entries()]
    .map(([initial, list]) => ({ initial, brands: list }))
    .sort((a, b) => {
      if (a.initial === OTHER_INITIAL) return 1;
      if (b.initial === OTHER_INITIAL) return -1;
      return a.initial.localeCompare(b.initial);
    });
}

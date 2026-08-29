import { env } from "@/shared/lib/env";
import brandLogosJson from "../assets/brand-logos.json";
import heroImageJson from "../assets/hero-image.json";
import productImagesJson from "../assets/product-images.json";

/**
 * Image resolution (client-safe). Two sources:
 * 1. Admin uploads in Supabase Storage (public buckets) — a bare storage path.
 * 2. Locally shipped assets under /public, downloaded by the asset pipelines
 *    (scripts/normalize-*.mjs) with provenance in the JSON manifests. These start
 *    with "/" and are served by Next directly.
 * An admin-uploaded storage path always wins over the shipped manifest.
 */

interface BrandLogoEntry {
  path: string | null;
  sourceUrl?: string;
  sourcePage?: string;
  retrievedAt?: string;
  format?: string;
  status?: "ok" | "not_found";
  notes?: string;
}

interface ProductImageEntry {
  path: string | null;
  variantLabel: string | null;
  sourceUrl?: string;
  sourcePage?: string;
  retrievedAt?: string;
  status?: "ok" | "not_found";
}

export interface HeroImageEntry {
  path: string;
  mobilePath?: string;
  photographer?: string;
  sourcePage?: string;
  license?: string;
  retrievedAt?: string;
}

const brandLogos = brandLogosJson as unknown as Record<
  string,
  BrandLogoEntry | undefined
>;
const productImages = productImagesJson as unknown as Record<
  string,
  ProductImageEntry[] | undefined
>;
const heroImage = heroImageJson as unknown as Partial<HeroImageEntry>;

export type PublicBucket = "product-images" | "brand-logos" | "site-media";

/** Storage path → public URL; local "/..." paths pass through untouched. */
export function publicImageUrlClient(
  bucket: PublicBucket,
  path: string,
): string {
  if (path.startsWith("/")) return path;
  return `${env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}`;
}

/** Brand logo URL: admin upload first, shipped official asset second, null → wordmark. */
export function resolveBrandLogoUrl(
  slug: string,
  dbLogoPath: string | null,
): string | null {
  if (dbLogoPath) return publicImageUrlClient("brand-logos", dbLogoPath);
  const entry = brandLogos[slug];
  if (entry && entry.status !== "not_found" && entry.path) return entry.path;
  return null;
}

/** Locally shipped product images for a slug (empty when none were sourced). */
export function shippedProductImages(
  slug: string,
): (ProductImageEntry & { path: string })[] {
  return (productImages[slug] ?? []).filter(
    (e): e is ProductImageEntry & { path: string } =>
      e.status !== "not_found" &&
      typeof e.path === "string" &&
      e.path.length > 0,
  );
}

/** Hero photo manifest, or null when the pipeline hasn't delivered one. */
export function shippedHeroImage(): HeroImageEntry | null {
  return heroImage.path ? (heroImage as HeroImageEntry) : null;
}

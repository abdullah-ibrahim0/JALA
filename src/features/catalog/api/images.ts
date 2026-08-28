import { env } from "@/shared/lib/env";

/** Client-safe public URL builder for public storage buckets. */
export function publicImageUrlClient(
  bucket: "product-images" | "brand-logos" | "site-media",
  path: string,
): string {
  return `${env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}`;
}

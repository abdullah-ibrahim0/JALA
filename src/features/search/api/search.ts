"use client";

import { z } from "zod";
import { createClient } from "@/shared/lib/supabase/client";
import { isUnbrandedBrand } from "@/features/catalog/house-brand";

/** Typo-tolerant bilingual search via the search_catalog RPC (BRIEF §6.2, §8.6). */

const result = z.object({
  brands: z.array(
    z.object({
      id: z.string(),
      slug: z.string(),
      name_en: z.string(),
      name_ar: z.string().nullable(),
      logo_path: z.string().nullable(),
    }),
  ),
  products: z.array(
    z.object({
      id: z.string(),
      slug: z.string(),
      name_en: z.string(),
      name_ar: z.string().nullable(),
      brand_name: z.string(),
      price_from: z.number().nullable(),
      image_path: z.string().nullable(),
    }),
  ),
  categories: z.array(
    z.object({
      id: z.string(),
      slug: z.string(),
      name_en: z.string(),
      name_ar: z.string().nullable(),
    }),
  ),
});
export type SearchResults = z.infer<typeof result>;

export async function searchCatalog(query: string): Promise<SearchResults> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("search_catalog", {
    p_query: query,
  });
  if (error) throw new Error(`search: ${error.message}`);
  const parsed = result.parse(data);
  return {
    ...parsed,
    // The import's catch-all bucket is not a brand (see house-brand.ts).
    brands: parsed.brands.filter((b) => !isUnbrandedBrand(b.slug)),
  };
}

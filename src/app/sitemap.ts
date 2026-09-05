import type { MetadataRoute } from "next";
import { createClient } from "@/shared/lib/supabase/server";
import { routing } from "@/i18n/routing";
import { siteUrl } from "@/shared/lib/site-url";

/**
 * Sitemap for the whole public catalog, in both locales.
 *
 * Every entry carries `alternates.languages` so Google treats /en/… and /ar/… as one
 * page in two languages rather than duplicates — the reason a bilingual store needs a
 * generated sitemap at all.
 *
 * Reads through the anon client, so RLS decides what is public; anything inactive is
 * invisible here for the same reason it is invisible on the site. If the database is
 * unreachable the static pages still ship — a partial sitemap beats a 500.
 */

const STATIC_PATHS = [
  "",
  "/shop",
  "/brands",
  "/offers",
  "/consultation",
  "/search",
];

/** PostgREST caps a response at 1000 rows. */
async function selectAll<T>(
  table: string,
  columns: string,
): Promise<T[]> {
  const supabase = await createClient();
  const size = 1000;
  const rows: T[] = [];
  for (let from = 0; ; from += size) {
    const { data, error } = await supabase
      .from(table)
      .select(columns)
      .eq("active", true)
      .range(from, from + size - 1);
    if (error || !data) break;
    rows.push(...(data as T[]));
    if (data.length < size) break;
  }
  return rows;
}

function entry(
  path: string,
  changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"],
  priority: number,
  lastModified?: string,
): MetadataRoute.Sitemap[number] {
  const base = siteUrl();
  return {
    url: `${base}/${routing.defaultLocale}${path}`,
    lastModified: lastModified ? new Date(lastModified) : undefined,
    changeFrequency,
    priority,
    alternates: {
      languages: Object.fromEntries(
        routing.locales.map((locale) => [locale, `${base}/${locale}${path}`]),
      ),
    },
  };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, categories, brands] = await Promise.all([
    selectAll<{ slug: string; updated_at: string }>(
      "products",
      "slug, updated_at",
    ).catch(() => []),
    selectAll<{ slug: string }>("categories", "slug").catch(() => []),
    selectAll<{ slug: string }>("brands", "slug").catch(() => []),
  ]);

  return [
    ...STATIC_PATHS.map((path) =>
      entry(path, "daily", path === "" ? 1 : 0.8),
    ),
    ...categories.map((c) => entry(`/c/${c.slug}`, "weekly", 0.7)),
    ...brands.map((b) => entry(`/b/${b.slug}`, "weekly", 0.6)),
    ...products.map((p) =>
      entry(`/p/${p.slug}`, "weekly", 0.5, p.updated_at),
    ),
  ];
}

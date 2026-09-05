import type { Metadata } from "next";
import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { browsePageServer } from "@/features/catalog/api/browse";
import {
  getActivePromotions,
  getAllProducts,
  getBrands,
  getCategories,
} from "@/features/catalog/api/catalog";
import { parseBrowseParams } from "@/features/catalog/browse-shared";
import {
  ShopBrowser,
  type CategoryFacet,
} from "@/features/catalog/components/shop-browser";
import type { Locale } from "@/i18n/routing";
import { SKIN_CONCERNS } from "@/shared/lib/concerns";
import { pickLocalized } from "@/shared/lib/localized";
import { safeQuery } from "@/shared/lib/safe-query";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("shop");
  return { title: t("title") };
}

export default async function ShopPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("shop");
  const tConcern = await getTranslations("concerns");
  const currentLocale = (await getLocale()) as Locale;

  const filters = parseBrowseParams(await searchParams);
  const [firstPage, promotions, brands, categories] = await Promise.all([
    browsePageServer(filters).catch(() => null),
    safeQuery(getActivePromotions(), [], "promotions"),
    safeQuery(getBrands(), [], "brands"),
    safeQuery(getCategories(), [], "categories"),
  ]);
  let page = firstPage;
  if (page === null) {
    // browse_catalog isn't applied to this database yet (scripts/seed-catalog.mjs
    // creates it) — fall back to a plain first page so the shop never renders empty.
    const fallback = await safeQuery(getAllProducts(24), [], "shop fallback");
    page = { products: fallback, total: fallback.length };
  }

  const categoryFacets: CategoryFacet[] = categories
    .filter((c) => c.parentId === null)
    .map((c) => ({
      slug: c.slug,
      label: pickLocalized(currentLocale, c.nameEn, c.nameAr),
      children: categories
        .filter((ch) => ch.parentId === c.id)
        .map((ch) => ({
          slug: ch.slug,
          label: pickLocalized(currentLocale, ch.nameEn, ch.nameAr),
        })),
    }));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="font-display mb-6 text-3xl font-semibold sm:text-4xl">
        {t("title")}
      </h1>
      <ShopBrowser
        initialFilters={filters}
        initialProducts={page.products}
        initialTotal={page.total}
        promotions={promotions}
        brands={brands.map((b) => ({
          slug: b.slug,
          label: b.nameEn,
          nameEn: b.nameEn,
          featured: b.featured,
          productCount: b.productCount,
          logoPath: b.logoPath,
        }))}
        categories={categoryFacets}
        concerns={SKIN_CONCERNS.map((slug) => ({
          slug,
          label: tConcern(slug),
        }))}
      />
    </div>
  );
}

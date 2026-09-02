import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import {
  getActivePromotions,
  getProductBySlug,
  getProductsByBrand,
  getProductsByConcern,
} from "@/features/catalog/api/catalog";
import { SKIN_CONCERNS, type SkinConcern } from "@/features/catalog/types";
import { loadSettings } from "@/features/catalog/api/load-settings";
import { ProductDetail } from "@/features/catalog/components/product-detail";
import { ProductRail } from "@/features/catalog/components/home-sections";
import type { Locale } from "@/i18n/routing";
import { pickLocalized } from "@/shared/lib/localized";
import { isUnbrandedBrand } from "@/features/catalog/house-brand";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const product = await getProductBySlug(slug).catch(() => null);
  if (!product) return {};
  const name = pickLocalized(locale as Locale, product.nameEn, product.nameAr);
  return {
    title: isUnbrandedBrand(product.brand.slug)
      ? name
      : `${name} — ${product.brand.nameEn}`,
    description:
      pickLocalized(
        locale as Locale,
        product.shortDescEn ?? "",
        product.shortDescAr,
      ) || undefined,
    // One canonical Latin slug, per-locale alternates (BRIEF §13.1).
    alternates: {
      canonical: `/${locale}/p/${slug}`,
      languages: { ar: `/ar/p/${slug}`, en: `/en/p/${slug}` },
    },
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);

  const product = await getProductBySlug(slug).catch(() => null);
  if (!product) notFound();

  const t = await getTranslations("product");
  const tConcerns = await getTranslations("concerns");
  const concern = product.skinConcerns.find((c): c is SkinConcern =>
    SKIN_CONCERNS.includes(c as SkinConcern),
  );
  const [promotions, settings, brandProducts, concernProducts] =
    await Promise.all([
      getActivePromotions().catch(() => []),
      loadSettings(),
      getProductsByBrand(product.brandId, 9).catch(() => []),
      concern
        ? getProductsByConcern(concern, 9).catch(() => [])
        : Promise.resolve([]),
    ]);

  const related = brandProducts.filter((p) => p.id !== product.id).slice(0, 8);
  const sameConcern = concernProducts
    .filter((p) => p.id !== product.id && !related.some((r) => r.id === p.id))
    .slice(0, 8);

  return (
    <>
      <ProductDetail
        product={product}
        promotions={promotions}
        whatsappNumber={settings.whatsappNumber}
        freeShippingThresholdEgp={settings.freeShippingThresholdEgp}
      />
      {concern && sameConcern.length > 0 && (
        <ProductRail
          title={t("forConcern", { concern: tConcerns(concern) })}
          href={`/concern/${concern}`}
          products={sameConcern}
          promotions={promotions}
        />
      )}
      {related.length > 0 && !isUnbrandedBrand(product.brand.slug) && (
        <ProductRail
          title={t("sameBrand", { brand: product.brand.nameEn })}
          href={`/b/${product.brand.slug}`}
          products={related}
          promotions={promotions}
        />
      )}
    </>
  );
}

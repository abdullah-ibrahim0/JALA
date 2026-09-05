import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import {
  getActivePromotions,
  getBrandBySlug,
  getProductsByBrand,
} from "@/features/catalog/api/catalog";
import { BrandLogo } from "@/features/catalog/components/brand-logo";
import { ProductGrid } from "@/features/catalog/components/product-grid";
import type { Locale } from "@/i18n/routing";
import { pickLocalized } from "@/shared/lib/localized";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; brand: string }>;
}): Promise<Metadata> {
  const { brand: slug } = await params;
  const brand = await getBrandBySlug(slug).catch(() => null);
  return brand ? { title: brand.nameEn } : {};
}

export default async function BrandPage({
  params,
}: {
  params: Promise<{ locale: string; brand: string }>;
}) {
  const { locale, brand: slug } = await params;
  setRequestLocale(locale);

  const brand = await getBrandBySlug(slug).catch(() => null);
  if (!brand) notFound();

  const [products, promotions] = await Promise.all([
    getProductsByBrand(brand.id, 48).catch(() => []),
    getActivePromotions().catch(() => []),
  ]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6 flex items-center gap-4">
        <div className="flex h-16 w-28 items-center justify-center rounded-xl border border-border bg-card p-2">
          <BrandLogo
            slug={brand.slug}
            nameEn={brand.nameEn}
            nameAr={pickLocalized(locale as Locale, brand.nameEn, brand.nameAr)}
            logoPath={brand.logoPath}
          />
        </div>
        <h1 className="font-display text-3xl font-semibold sm:text-4xl">
          {pickLocalized(locale as Locale, brand.nameEn, brand.nameAr)}
        </h1>
      </div>
      <ProductGrid products={products} promotions={promotions} />
    </div>
  );
}

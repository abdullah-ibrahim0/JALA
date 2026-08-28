import { getTranslations, setRequestLocale } from "next-intl/server";
import { getBrands } from "@/features/catalog/api/catalog";
import { publicImageUrlClient } from "@/features/catalog/api/images";
import { BrandLogo } from "@/features/catalog/components/brand-logo";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { pickLocalized } from "@/shared/lib/localized";

export default async function BrandsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("brandsPage");
  const brands = await getBrands().catch(() => []);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="mb-6 font-display text-3xl font-semibold sm:text-4xl">
        {t("title")}
      </h1>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {brands.map((brand) => (
          <Link
            key={brand.id}
            href={`/b/${brand.slug}`}
            className="flex h-24 items-center justify-center rounded-xl border border-border bg-card p-4 transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-ring"
          >
            <BrandLogo
              nameEn={brand.nameEn}
              nameAr={pickLocalized(
                locale as Locale,
                brand.nameEn,
                brand.nameAr,
              )}
              logoUrl={
                brand.logoPath
                  ? publicImageUrlClient("brand-logos", brand.logoPath)
                  : null
              }
            />
          </Link>
        ))}
      </div>
    </div>
  );
}

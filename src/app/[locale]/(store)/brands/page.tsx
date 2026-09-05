import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getBrands } from "@/features/catalog/api/catalog";
import { BrandDirectory } from "@/features/catalog/components/brand-directory";
import type { Locale } from "@/i18n/routing";
import { pickLocalized } from "@/shared/lib/localized";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("brandsPage");
  return { title: t("title") };
}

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
      <div className="mb-6">
        <h1 className="font-display text-3xl font-semibold sm:text-4xl">
          {t("title")}
        </h1>
        <p className="mt-1 text-muted-foreground">{t("subtitle")}</p>
      </div>
      <BrandDirectory
        brands={brands.map((brand) => ({
          ...brand,
          label: pickLocalized(locale as Locale, brand.nameEn, brand.nameAr),
        }))}
      />
    </div>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import {
  getActivePromotions,
  getCategories,
  getProductsByCategory,
} from "@/features/catalog/api/catalog";
import { ProductGrid } from "@/features/catalog/components/product-grid";
import type { Locale } from "@/i18n/routing";
import { pickLocalized } from "@/shared/lib/localized";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; category: string }>;
}): Promise<Metadata> {
  const { locale, category: slug } = await params;
  const categories = await getCategories().catch(() => []);
  const category = categories.find((c) => c.slug === slug);
  if (!category) return {};
  return {
    title: pickLocalized(locale as Locale, category.nameEn, category.nameAr),
  };
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ locale: string; category: string }>;
}) {
  const { locale, category: slug } = await params;
  setRequestLocale(locale);

  const categories = await getCategories().catch(() => []);
  const category = categories.find((c) => c.slug === slug);
  if (!category) notFound();

  // A parent category (e.g. skincare) lists its own + all child products.
  const ids = [
    category.id,
    ...categories.filter((c) => c.parentId === category.id).map((c) => c.id),
  ];
  const [products, promotions] = await Promise.all([
    getProductsByCategory(ids, 48).catch(() => []),
    getActivePromotions().catch(() => []),
  ]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="mb-6 font-display text-3xl font-semibold sm:text-4xl">
        {pickLocalized(locale as Locale, category.nameEn, category.nameAr)}
      </h1>
      <ProductGrid products={products} promotions={promotions} />
    </div>
  );
}

import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import {
  getActivePromotions,
  getProductsByConcern,
} from "@/features/catalog/api/catalog";
import { ProductGrid } from "@/features/catalog/components/product-grid";
import { SKIN_CONCERNS, type SkinConcern } from "@/features/catalog/types";

export default async function ConcernPage({
  params,
}: {
  params: Promise<{ locale: string; concern: string }>;
}) {
  const { locale, concern } = await params;
  setRequestLocale(locale);

  if (!SKIN_CONCERNS.includes(concern as SkinConcern)) notFound();
  const t = await getTranslations("concerns");

  const [products, promotions] = await Promise.all([
    getProductsByConcern(concern, 48).catch(() => []),
    getActivePromotions().catch(() => []),
  ]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="mb-6 font-display text-3xl font-semibold sm:text-4xl">
        {t(concern as SkinConcern)}
      </h1>
      <ProductGrid products={products} promotions={promotions} />
    </div>
  );
}

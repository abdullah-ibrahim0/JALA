import { getTranslations, setRequestLocale } from "next-intl/server";
import {
  getActivePromotions,
  getAllProducts,
} from "@/features/catalog/api/catalog";
import { ProductGrid } from "@/features/catalog/components/product-grid";

export default async function ShopPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("shop");
  const [products, promotions] = await Promise.all([
    getAllProducts(48).catch(() => []),
    getActivePromotions().catch(() => []),
  ]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="mb-6 font-display text-3xl font-semibold sm:text-4xl">
        {t("title")}
      </h1>
      <ProductGrid products={products} promotions={promotions} />
    </div>
  );
}

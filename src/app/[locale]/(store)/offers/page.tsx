import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import {
  getActivePromotions,
  getAllProducts,
  toCardData,
} from "@/features/catalog/api/catalog";
import { ProductGrid } from "@/features/catalog/components/product-grid";
import { Link } from "@/i18n/navigation";

/** Offers page — only products with a REAL computed saving right now (BRIEF §8.2 #4). */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("offersPage");
  return { title: t("title") };
}

export default async function OffersPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("offersPage");

  const [products, promotions] = await Promise.all([
    getAllProducts(96).catch(() => []),
    getActivePromotions().catch(() => []),
  ]);

  const discounted = products.filter((p) => {
    const card = toCardData(p, promotions);
    return card?.price.discountPercent != null;
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="mb-6 font-display text-3xl font-semibold sm:text-4xl">
        {t("title")}
      </h1>
      {discounted.length === 0 ? (
        <div className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-2xl bg-surface-blush px-6 py-14 text-center">
          <p className="font-display text-2xl font-semibold">{t("empty")}</p>
          <p className="text-muted-foreground">{t("emptyHint")}</p>
          <Link
            href="/shop"
            className="mt-2 rounded-lg bg-primary px-5 py-2.5 font-semibold text-primary-foreground hover:bg-primary-pressed"
          >
            {(await getTranslations("shop"))("title")}
          </Link>
        </div>
      ) : (
        <ProductGrid products={discounted} promotions={promotions} />
      )}
    </div>
  );
}

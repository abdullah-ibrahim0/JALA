import { getTranslations, setRequestLocale } from "next-intl/server";
import {
  getActivePromotions,
  getAllProducts,
  getBestSellers,
  getBrands,
  getCategories,
  getNewArrivals,
  toCardData,
} from "@/features/catalog/api/catalog";
import { publicImageUrlClient } from "@/features/catalog/api/images";
import { loadSettings } from "@/features/catalog/api/load-settings";
import {
  BrandStrip,
  CategoryTiles,
  ConcernTiles,
  ConsultationBand,
  ProductRail,
} from "@/features/catalog/components/home-sections";
import { Hero } from "@/features/catalog/components/hero";
import { whatsappLink } from "@/shared/lib/phone";
import { Reveal } from "@/shared/ui/motion/reveal";
import { safeQuery } from "@/shared/lib/safe-query";
import type { Product, Promotion } from "@/features/catalog/types";

const DEFAULT_SECTION_ORDER = [
  "offers",
  "brands",
  "categories",
  "new_arrivals",
  "best_sellers",
  "concerns",
  "consultation",
];

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home");

  const [
    settings,
    promotions,
    brands,
    categories,
    newArrivals,
    bestSellers,
    catalog,
  ] = await Promise.all([
    loadSettings(),
    safeQuery<Promotion[]>(getActivePromotions(), [], "promotions"),
    safeQuery(getBrands(), [], "brands"),
    safeQuery(getCategories(), [], "categories"),
    safeQuery<Product[]>(getNewArrivals(8), [], "new arrivals"),
    safeQuery<Product[]>(getBestSellers(8), [], "best sellers"),
    safeQuery<Product[]>(getAllProducts(96), [], "catalog"),
  ]);

  // Category tiles are built from the store's own packshots — up to three per tile.
  const tileImages: Record<string, string[]> = {};
  for (const product of catalog) {
    const image = product.images[0];
    if (!image) continue;
    const list = (tileImages[product.categoryId] ??= []);
    if (list.length < 3) {
      list.push(publicImageUrlClient("product-images", image.path));
    }
  }

  // Offers = products whose effective price actually saves money right now.
  const discounted = [...newArrivals, ...bestSellers]
    .filter((p, i, all) => all.findIndex((other) => other.id === p.id) === i)
    .filter((p) => {
      const card = toCardData(p, promotions);
      return card?.price.discountPercent != null;
    })
    .slice(0, 8);

  const whatsappHref = settings.whatsappNumber
    ? whatsappLink(settings.whatsappNumber)
    : null;

  // The owner controls section order and visibility from the admin (BRIEF §8.2).
  const configured =
    settings.homepageSections.length > 0
      ? settings.homepageSections
          .filter((s) => s.enabled)
          .sort((a, b) => a.sort_order - b.sort_order)
          .map((s) => s.key)
      : DEFAULT_SECTION_ORDER;

  const sections: Record<string, React.ReactNode> = {
    offers: (
      <ProductRail
        key="offers"
        title={t("offers")}
        href="/offers"
        products={discounted}
        promotions={promotions}
      />
    ),
    brands: <BrandStrip key="brands" brands={brands} />,
    categories: (
      <CategoryTiles
        key="categories"
        categories={categories}
        tileImages={tileImages}
      />
    ),
    new_arrivals: (
      <ProductRail
        key="new_arrivals"
        title={t("newArrivals")}
        href="/shop"
        products={newArrivals}
        promotions={promotions}
      />
    ),
    best_sellers: (
      <ProductRail
        key="best_sellers"
        title={t("bestSellers")}
        href="/shop"
        products={bestSellers}
        promotions={promotions}
      />
    ),
    concerns: <ConcernTiles key="concerns" />,
    consultation: (
      <ConsultationBand key="consultation" whatsappHref={whatsappHref} />
    ),
  };

  return (
    <>
      <Hero settings={settings} />
      {configured.map((key) =>
        sections[key] ? <Reveal key={key}>{sections[key]}</Reveal> : null,
      )}
    </>
  );
}

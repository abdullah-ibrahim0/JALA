import { getTranslations, setRequestLocale } from "next-intl/server";
import {
  getActivePromotions,
  getBestSellers,
  getBrands,
  getCategories,
  getNewArrivals,
  toCardData,
} from "@/features/catalog/api/catalog";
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

async function safe<T>(promise: Promise<T>, fallback: T): Promise<T> {
  try {
    return await promise;
  } catch (error) {
    console.error("home section data failed", error);
    return fallback;
  }
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home");

  const [settings, promotions, brands, categories, newArrivals, bestSellers] =
    await Promise.all([
      loadSettings(),
      safe<Promotion[]>(getActivePromotions(), []),
      safe(getBrands(), []),
      safe(getCategories(), []),
      safe<Product[]>(getNewArrivals(8), []),
      safe<Product[]>(getBestSellers(8), []),
    ]);

  // Offers = products whose effective price actually saves money right now.
  const discounted = [...newArrivals, ...bestSellers]
    .filter((p, i, all) => all.findIndex((other) => other.id === p.id) === i)
    .filter((p) => {
      const card = toCardData(p, promotions);
      return card?.price.discountPercent != null;
    })
    // One full row on desktop; the offers page carries the rest.
    .slice(0, 4);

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
    categories: <CategoryTiles key="categories" categories={categories} />,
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
      <Hero />
      {configured.map((key) =>
        sections[key] ? <Reveal key={key}>{sections[key]}</Reveal> : null,
      )}
    </>
  );
}

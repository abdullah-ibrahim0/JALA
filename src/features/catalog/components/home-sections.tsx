import {
  Bandaids,
  Cloud,
  Drop,
  Eye,
  Feather,
  Flask,
  Hand,
  Hourglass,
  MaskHappy,
  Palette,
  Scissors,
  Sparkle,
  Sun,
  Waves,
  WhatsappLogo,
} from "@phosphor-icons/react/dist/ssr";
import type { Icon } from "@phosphor-icons/react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

import type { Locale } from "@/i18n/routing";
import { pickLocalized } from "@/shared/lib/localized";
import type { Brand, Category, Product, Promotion } from "../types";
import { toCardData } from "../api/catalog";
import { ProductCard } from "./product-card";
import { BrandMarquee } from "./brand-marquee";
import { RailCarousel } from "./rail-carousel";
import Image from "next/image";

/** Decorative category marks — one Phosphor family, regular weight, aria-hidden. */
const CATEGORY_ICONS: Record<string, Icon> = {
  skincare: Sparkle,
  cleanser: Drop,
  toner: Waves,
  serum: Flask,
  moisturizer: Cloud,
  "sun-care": Sun,
  mask: MaskHappy,
  "eye-lip": Eye,
  makeup: Palette,
  hair: Scissors,
  body: Hand,
};

const CONCERN_ICONS: Record<string, Icon> = {
  acne: Bandaids,
  pigmentation: Sun,
  dryness: Drop,
  aging: Hourglass,
  sensitivity: Feather,
  oiliness: Waves,
};

/** Product rail: Embla carousel with arrows, swipe on touch (DECISIONS D-012). */
export async function ProductRail({
  title,
  href,
  products,
  promotions,
}: {
  title: string;
  href: string;
  products: Product[];
  promotions: Promotion[];
}) {
  const t = await getTranslations("common");
  if (products.length === 0) return null;
  const cards = products
    .map((p) => toCardData(p, promotions))
    .filter((c) => c !== null);

  return (
    <RailCarousel title={title} href={href} seeAllLabel={t("seeAll")}>
      {cards.map((card) => (
        <ProductCard key={card.product.id} data={card} />
      ))}
    </RailCarousel>
  );
}

/** Brand logo strip (BRIEF §8.2 #5) — real scroll, visible affordance, no mystery swipe. */
export async function BrandStrip({ brands }: { brands: Brand[] }) {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("home");
  const tc = await getTranslations("common");
  if (brands.length === 0) return null;

  return (
    <section className="bg-surface-blush py-8 sm:py-10">
      <div className="mx-auto max-w-6xl px-4">
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h2 className="font-display text-2xl font-semibold sm:text-3xl">
            {t("shopByBrand")}
          </h2>
          <Link
            href="/brands"
            className="me-12 shrink-0 text-sm font-medium text-magenta hover:text-magenta"
          >
            {tc("seeAll")}
          </Link>
        </div>
        <BrandMarquee
          brands={brands.map((brand) => ({
            id: brand.id,
            slug: brand.slug,
            nameEn: brand.nameEn,
            nameLocalized: pickLocalized(locale, brand.nameEn, brand.nameAr),
            logoPath: brand.logoPath,
          }))}
        />
      </div>
    </section>
  );
}

/**
 * Category tiles (§8.2 #6): the store's own packshots composed on a pink gradient —
 * no stock models (owner decision, D-012). White packshot canvases blend into the tile
 * via multiply so products appear cut out; label + live count anchor the bottom.
 */
export async function CategoryTiles({
  categories,
  tileImages,
}: {
  categories: Category[];
  tileImages: Record<string, string[]>;
}) {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("home");
  const visible = categories.filter((c) => c.productCount > 0);
  if (visible.length === 0) return null;

  const OFFSETS = [
    "z-20 w-[52%]",
    "z-10 w-[36%] -translate-x-[70%] translate-y-[6%] rotate-[-8deg] rtl:translate-x-[70%] rtl:rotate-[8deg]",
    "z-10 w-[36%] translate-x-[70%] translate-y-[2%] rotate-[8deg] rtl:-translate-x-[70%] rtl:rotate-[-8deg]",
  ];

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:py-10">
      <h2 className="mb-4 font-display text-2xl sm:text-3xl">
        {t("shopByCategory")}
      </h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {visible.map((category) => {
          const CategoryIcon = CATEGORY_ICONS[category.slug] ?? Sparkle;
          const label = pickLocalized(locale, category.nameEn, category.nameAr);
          const images = tileImages[category.id] ?? [];
          return (
            <Link
              key={category.id}
              href={`/c/${category.slug}`}
              className="group relative aspect-[4/5] overflow-hidden rounded-2xl bg-gradient-to-b from-primary via-secondary to-surface-blush shadow-sm transition-all hover:-translate-y-1 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-ring"
            >
              {images.length > 0 ? (
                <span className="absolute inset-x-[8%] top-[7%] bottom-[36%] flex items-center justify-center">
                  {images.map((src, i) => (
                    <span
                      key={src}
                      className={`absolute aspect-[4/5] overflow-hidden rounded-xl transition-transform duration-500 group-hover:scale-[1.04] motion-reduce:transition-none ${OFFSETS[i] ?? ""}`}
                    >
                      <Image
                        src={src}
                        alt=""
                        fill
                        sizes="(max-width: 640px) 30vw, 15vw"
                        className="object-cover mix-blend-multiply"
                      />
                    </span>
                  ))}
                </span>
              ) : (
                <span className="absolute inset-0 flex items-center justify-center text-magenta">
                  <CategoryIcon size={56} weight="duotone" aria-hidden="true" />
                </span>
              )}
              <span className="absolute inset-x-0 bottom-0 z-30 flex flex-col gap-0.5 bg-gradient-to-t from-surface-blush via-surface-blush/95 to-transparent px-4 pt-8 pb-4 text-foreground">
                <span className="text-base font-bold leading-tight sm:text-lg">
                  {label}
                </span>
                <span className="price text-sm text-foreground/70">
                  {t("productCount", { count: category.productCount })}
                </span>
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

const CONCERN_KEYS = [
  "acne",
  "pigmentation",
  "dryness",
  "aging",
  "sensitivity",
  "oiliness",
] as const;

/** Shop-by-concern tiles — the section that separates a cosmetics store from a generic shop. */
export async function ConcernTiles() {
  const t = await getTranslations("concerns");
  return (
    <section className="bg-surface-blush py-8 sm:py-10">
      <div className="mx-auto max-w-6xl px-4">
        <h2 className="mb-4 font-display text-2xl font-semibold sm:text-3xl">
          {t("title")}
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {CONCERN_KEYS.map((key) => {
            const ConcernIcon = CONCERN_ICONS[key] ?? Sparkle;
            return (
              <Link
                key={key}
                href={`/concern/${key}`}
                className="group flex flex-col items-center gap-3 rounded-xl border border-blush bg-card px-4 py-6 text-center font-medium transition-all hover:-translate-y-0.5 hover:border-magenta hover:shadow-md focus-visible:outline-2 focus-visible:outline-ring"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-blush text-magenta transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                  <ConcernIcon size={24} aria-hidden="true" />
                </span>
                <span className="group-hover:text-magenta">{t(key)}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/** Free consultation band (§8.2 #11) — the differentiator, designed, not a green bubble. */
export async function ConsultationBand({
  whatsappHref,
}: {
  whatsappHref: string | null;
}) {
  const t = await getTranslations("home");
  const tc = await getTranslations("consultation");

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
      <div className="rounded-3xl bg-primary px-6 py-10 text-primary-foreground sm:px-12">
        <h2 className="font-display text-3xl font-semibold sm:text-4xl">
          {t("consultationTitle")}
        </h2>
        <p className="mt-3 max-w-xl text-foreground/85">
          {t("consultationBody")}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          {whatsappHref && (
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-magenta px-6 py-3 font-semibold text-magenta-foreground shadow-sm transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-plum"
            >
              <WhatsappLogo size={20} weight="fill" aria-hidden="true" />
              {t("consultationCta")}
            </a>
          )}
          <Link
            href="/consultation"
            className="rounded-full border border-plum/30 bg-card px-6 py-3 font-semibold text-foreground transition-colors hover:border-plum focus-visible:outline-2 focus-visible:outline-plum"
          >
            {tc("title")}
          </Link>
        </div>
        <p className="mt-4 text-xs text-foreground/70">{tc("disclaimer")}</p>
      </div>
    </section>
  );
}

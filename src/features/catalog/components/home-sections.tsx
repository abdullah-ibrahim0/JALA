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
import { lifestyleImage } from "../api/images";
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
    <section className="bg-pink py-8 text-pink-foreground sm:py-10">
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
 * Category tiles (§8.2 #6): editorial photography with ONE cohesive treatment — a
 * plum-to-transparent gradient for legibility and a faint pink tint so mixed shoots read
 * as a single campaign. Falls back to a pink gradient + icon when a photo is missing.
 */
export async function CategoryTiles({
  categories,
}: {
  categories: Category[];
}) {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("home");
  const visible = categories.filter((c) => c.productCount > 0);
  if (visible.length === 0) return null;

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:py-10">
      <h2 className="mb-4 font-display text-2xl sm:text-3xl">
        {t("shopByCategory")}
      </h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {visible.map((category) => {
          const CategoryIcon = CATEGORY_ICONS[category.slug] ?? Sparkle;
          const label = pickLocalized(locale, category.nameEn, category.nameAr);
          const photo = lifestyleImage(`cat-${category.slug}`);
          return (
            <Link
              key={category.id}
              href={`/c/${category.slug}`}
              className="group relative aspect-[4/5] overflow-hidden rounded-2xl bg-pink shadow-sm transition-all hover:-translate-y-1 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-ring"
            >
              {photo ? (
                <>
                  <Image
                    src={photo.path}
                    alt=""
                    fill
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                    className="object-cover transition-transform duration-700 group-hover:scale-105 motion-reduce:transition-none"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 bg-pink/15 mix-blend-multiply"
                  />
                </>
              ) : (
                <span className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-pink to-surface-blush text-magenta">
                  <CategoryIcon size={56} weight="duotone" aria-hidden="true" />
                </span>
              )}
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-plum/90 via-plum/40 to-transparent"
              />
              <span className="absolute inset-x-0 bottom-0 flex flex-col gap-0.5 p-4 text-card">
                <span className="text-base font-bold leading-tight sm:text-lg">
                  {label}
                </span>
                <span className="price text-sm text-card/80">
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
                  <ConcernIcon size={26} weight="duotone" aria-hidden="true" />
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
      <div className="rounded-3xl bg-pink px-6 py-10 text-pink-foreground sm:px-12">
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
              className="inline-flex items-center gap-2 rounded-full bg-plum px-6 py-3 font-semibold text-card shadow-sm transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-plum"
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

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
import { Reveal } from "@/shared/ui/motion/reveal";
import type { Brand, Category, Product, Promotion } from "../types";
import { toCardData } from "../api/catalog";
import { ProductCard } from "./product-card";
import { BrandMarquee } from "./brand-marquee";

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

/** Horizontal product rail with scroll-snap; grid on desktop. */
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
    <section className="mx-auto max-w-6xl px-4 py-8 sm:py-10">
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h2 className="font-display text-2xl font-semibold sm:text-3xl">
          {title}
        </h2>
        <Link
          href={href}
          className="shrink-0 text-sm font-medium text-primary hover:text-primary-pressed"
        >
          {t("seeAll")}
        </Link>
      </div>
      <Reveal
        stagger
        className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:px-0 lg:grid-cols-4"
      >
        {cards.map((card) => (
          <div
            key={card.product.id}
            data-reveal-item
            className="w-[44vw] max-w-52 shrink-0 snap-start sm:w-auto sm:max-w-none"
          >
            <ProductCard data={card} />
          </div>
        ))}
      </Reveal>
    </section>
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
            className="me-12 shrink-0 text-sm font-medium text-primary hover:text-primary-pressed"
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

/** Category tiles with live product counts (§8.2 #6 — counts build trust). */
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
      <h2 className="mb-4 font-display text-2xl font-semibold sm:text-3xl">
        {t("shopByCategory")}
      </h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {visible.map((category) => {
          const CategoryIcon = CATEGORY_ICONS[category.slug] ?? Sparkle;
          return (
            <Link
              key={category.id}
              href={`/c/${category.slug}`}
              className="group flex items-start gap-3 rounded-xl border border-border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-blush hover:shadow-md focus-visible:outline-2 focus-visible:outline-ring"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-blush text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                <CategoryIcon size={22} aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block font-medium group-hover:text-primary">
                  {pickLocalized(locale, category.nameEn, category.nameAr)}
                </span>
                <span className="price mt-0.5 block text-sm text-muted-foreground">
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
                className="group flex flex-col items-center gap-3 rounded-xl border border-blush bg-card px-4 py-6 text-center font-medium transition-all hover:-translate-y-0.5 hover:border-primary hover:shadow-md focus-visible:outline-2 focus-visible:outline-ring"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-blush text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                  <ConcernIcon size={24} aria-hidden="true" />
                </span>
                <span className="group-hover:text-primary">{t(key)}</span>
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
      <div className="rounded-2xl bg-primary px-6 py-10 text-primary-foreground sm:px-12">
        <h2 className="font-display text-3xl font-semibold sm:text-4xl">
          {t("consultationTitle")}
        </h2>
        <p className="mt-3 max-w-xl text-primary-foreground/90">
          {t("consultationBody")}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          {whatsappHref && (
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg bg-background px-5 py-2.5 font-semibold text-primary transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-primary-foreground"
            >
              <WhatsappLogo size={20} weight="fill" aria-hidden="true" />
              {t("consultationCta")}
            </a>
          )}
          <Link
            href="/consultation"
            className="rounded-lg border border-primary-foreground/40 px-5 py-2.5 font-semibold transition-colors hover:bg-primary-pressed focus-visible:outline-2 focus-visible:outline-primary-foreground"
          >
            {tc("title")}
          </Link>
        </div>
        <p className="mt-4 text-xs text-primary-foreground/70">
          {tc("disclaimer")}
        </p>
      </div>
    </section>
  );
}

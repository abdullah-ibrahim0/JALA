import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { pickLocalized } from "@/shared/lib/localized";
import { publicImageUrlClient } from "../api/images";
import type { Brand, Category, Product, Promotion } from "../types";
import { toCardData } from "../api/catalog";
import { ProductCard } from "./product-card";
import { BrandLogo } from "./brand-logo";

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
      <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:px-0 lg:grid-cols-4">
        {cards.map((card) => (
          <div
            key={card.product.id}
            className="w-[44vw] max-w-52 shrink-0 snap-start sm:w-auto sm:max-w-none"
          >
            <ProductCard data={card} />
          </div>
        ))}
      </div>
    </section>
  );
}

/** Brand logo strip (BRIEF §8.2 #5) — real scroll, visible affordance, no mystery swipe. */
export async function BrandStrip({ brands }: { brands: Brand[] }) {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("home");
  if (brands.length === 0) return null;

  return (
    <section className="bg-surface-blush py-8 sm:py-10">
      <div className="mx-auto max-w-6xl px-4">
        <h2 className="mb-4 font-display text-2xl font-semibold sm:text-3xl">
          {t("shopByBrand")}
        </h2>
        <div
          className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-3 [scrollbar-width:thin] sm:mx-0 sm:px-0"
          role="list"
        >
          {brands.map((brand) => (
            <Link
              key={brand.id}
              role="listitem"
              href={`/b/${brand.slug}`}
              className="flex h-20 w-32 shrink-0 items-center justify-center rounded-xl border border-border bg-card p-3 transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-ring"
            >
              <BrandLogo
                nameEn={brand.nameEn}
                nameAr={pickLocalized(locale, brand.nameEn, brand.nameAr)}
                logoUrl={
                  brand.logoPath
                    ? publicImageUrlClient("brand-logos", brand.logoPath)
                    : null
                }
              />
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Category tiles with live product counts (§8.2 #6 — counts build trust). */
export async function CategoryTiles({ categories }: { categories: Category[] }) {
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
        {visible.map((category) => (
          <Link
            key={category.id}
            href={`/c/${category.slug}`}
            className="group rounded-xl border border-border bg-card p-4 transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-ring"
          >
            <p className="font-medium group-hover:text-primary">
              {pickLocalized(locale, category.nameEn, category.nameAr)}
            </p>
            <p className="price mt-1 text-sm text-muted-foreground">
              {t("productCount", { count: category.productCount })}
            </p>
          </Link>
        ))}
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
          {CONCERN_KEYS.map((key) => (
            <Link
              key={key}
              href={`/concern/${key}`}
              className="rounded-xl border border-blush bg-card px-4 py-5 text-center font-medium transition-all hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
            >
              {t(key)}
            </Link>
          ))}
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
              className="rounded-lg bg-background px-5 py-2.5 font-semibold text-primary transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-primary-foreground"
            >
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

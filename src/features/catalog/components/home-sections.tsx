import {
  Bandaids,
  ChatCircleDots,
  Cloud,
  Drop,
  Eye,
  Feather,
  Flask,
  Hand,
  Handshake,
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
import { buildCategoryTree, homepageCategories } from "../category-tree";
import { homepageBrands } from "../brand-picks";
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

/**
 * Brand logo strip (BRIEF §8.2 #5) — real scroll, visible affordance, no mystery swipe.
 *
 * Shows a lead of ~15, not all 256: the owner's featured picks once they tick any in
 * Admin → Brands, deepest ranges until then (see brand-picks.ts). "All 256 brands"
 * links to the searchable A–Z directory.
 */
export async function BrandStrip({ brands }: { brands: Brand[] }) {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("home");
  const lead = homepageBrands(brands);
  if (lead.length === 0) return null;

  return (
    <section className="bg-pink py-8 text-pink-foreground sm:py-10">
      <div className="mx-auto max-w-6xl px-4">
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h2 className="font-display text-2xl font-semibold sm:text-3xl">
            {t("shopByBrand")}
          </h2>
          <Link
            href="/brands"
            className="me-12 shrink-0 text-sm font-semibold text-magenta hover:underline"
          >
            {t("allBrands", { count: brands.length })}
          </Link>
        </div>
        <BrandMarquee
          brands={lead.map((brand) => ({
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
 *
 * Departments only. Before the import this rendered every category with stock, which
 * after it meant 24 tiles — the sub-categories (For Her/For Him, Face/Eye/Lip Makeup…)
 * now live in the header mega-menu and on each department page instead. Counts are
 * rolled up because departments hold almost no products directly.
 */
export async function CategoryTiles({
  categories,
}: {
  categories: Category[];
}) {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("home");
  const visible = homepageCategories(buildCategoryTree(categories));
  if (visible.length === 0) return null;

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:py-10">
      <h2 className="mb-4 font-display text-2xl sm:text-3xl">
        {t("shopByCategory")}
      </h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {visible.map(({ category, children, totalCount }) => {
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
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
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
                  {t("productCount", { count: totalCount })}
                </span>
                {children.length > 0 && (
                  <span className="line-clamp-1 text-[11px] text-card/70">
                    {children
                      .slice(0, 3)
                      .map((c) => pickLocalized(locale, c.nameEn, c.nameAr))
                      .join(" · ")}
                  </span>
                )}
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

/**
 * Shop-by-concern tiles — the section that separates a cosmetics store from a generic shop.
 *
 * A round portrait rather than the square photo tile the departments use, so the two
 * photo sections above and below each other stay visually distinct. Round also crops
 * kindly: these are faces, and a circle keeps the eye on the face rather than on
 * whatever the frame's corners caught.
 *
 * Art direction is deliberate and worth keeping: every photo shows CARE or OUTCOME —
 * clear skin, a cotton pad, a calm face — never the concern itself. Stock libraries
 * are full of acne close-ups and frowning wrinkle shots; putting one on a shop tile
 * tells a customer her skin is a problem, and edges toward the medical framing
 * BRIEF §9 rules out. Provenance for all six is in lifestyle-images.json.
 *
 * The icon stays as the fallback, so a missing photo degrades to the old design
 * instead of a hole.
 */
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
            const photo = lifestyleImage(`concern-${key}`);
            return (
              <Link
                key={key}
                href={`/concern/${key}`}
                className="group flex flex-col items-center gap-3 rounded-2xl border border-blush bg-card px-3 py-5 text-center font-medium transition-all hover:-translate-y-0.5 hover:border-magenta hover:shadow-md focus-visible:outline-2 focus-visible:outline-ring"
              >
                {photo?.squarePath ? (
                  <span className="relative block aspect-square w-20 overflow-hidden rounded-full ring-1 ring-blush transition-[box-shadow,transform] duration-300 group-hover:ring-2 group-hover:ring-magenta sm:w-24">
                    <Image
                      src={photo.squarePath}
                      alt=""
                      fill
                      sizes="(max-width: 640px) 96px, 112px"
                      className="object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
                    />
                  </span>
                ) : (
                  <span className="flex size-20 items-center justify-center rounded-full bg-surface-blush text-magenta transition-colors group-hover:bg-primary group-hover:text-primary-foreground sm:size-24">
                    <ConcernIcon size={30} weight="duotone" aria-hidden="true" />
                  </span>
                )}
                <span className="text-sm leading-snug group-hover:text-magenta sm:text-base">
                  {t(key)}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/** The three reasons to ask, so the band argues for itself instead of just offering. */
const CONSULTATION_POINTS = [
  { key: "free", icon: Sparkle },
  { key: "fast", icon: ChatCircleDots },
  { key: "honest", icon: Handshake },
] as const;

/**
 * Free consultation band (§8.2 #11) — the differentiator, and the owner's single
 * biggest selling point against a marketplace.
 *
 * Editorial half + argument half: a face looking straight at the reader (a person is
 * offering the advice, not a form), three reasons to take it, then the number in
 * plain sight. Claim-free per BRIEF §9 — guidance, never a medical promise.
 */
export async function ConsultationBand({
  whatsappHref,
  phoneDisplay,
}: {
  whatsappHref: string | null;
  phoneDisplay: string | null;
}) {
  const t = await getTranslations("home");
  const tc = await getTranslations("consultation");
  const photo = lifestyleImage("cat-toner");

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
      <div className="grid overflow-hidden rounded-3xl bg-pink text-pink-foreground shadow-sm md:grid-cols-[0.85fr_1.15fr]">
        {photo && (
          <div className="relative order-last min-h-56 md:order-first md:min-h-[26rem]">
            <Image
              src={photo.path}
              alt=""
              fill
              sizes="(max-width: 768px) 100vw, 40vw"
              className="object-cover object-top"
            />
            {/* Ties a neutral studio shot to the band's pink without recolouring it. */}
            <span
              aria-hidden="true"
              className="absolute inset-0 bg-pink/20 mix-blend-multiply"
            />
          </div>
        )}

        <div className="flex flex-col justify-center gap-5 px-6 py-10 sm:px-10 sm:py-12">
          <div>
            <p className="text-xs font-bold tracking-widest text-magenta uppercase">
              {tc("title")}
            </p>
            <h2 className="font-display mt-2 text-3xl leading-tight font-semibold sm:text-4xl">
              {t("consultationTitle")}
            </h2>
            <p className="mt-3 max-w-md text-foreground/85">
              {t("consultationBody")}
            </p>
          </div>

          <ul className="flex flex-col gap-2.5">
            {CONSULTATION_POINTS.map(({ key, icon: PointIcon }) => (
              <li key={key} className="flex items-start gap-2.5 text-sm">
                <span className="mt-px flex size-6 shrink-0 items-center justify-center rounded-full bg-card text-magenta">
                  <PointIcon size={14} weight="fill" aria-hidden="true" />
                </span>
                <span className="text-foreground/90">
                  {t(`consultationPoint.${key}`)}
                </span>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap items-center gap-3">
            {whatsappHref && (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-12 items-center gap-2 rounded-full bg-plum px-6 font-semibold text-card shadow-sm transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum"
              >
                <WhatsappLogo size={20} weight="fill" aria-hidden="true" />
                {t("consultationCta")}
              </a>
            )}
            <Link
              href="/consultation"
              className="inline-flex h-12 items-center rounded-full border border-plum/30 bg-card px-6 font-semibold text-foreground transition-colors hover:border-plum focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum"
            >
              {tc("formCta")}
            </Link>
            {phoneDisplay && (
              <span
                data-ltr-run
                className="price text-sm font-semibold text-foreground/80"
              >
                {phoneDisplay}
              </span>
            )}
          </div>

          <p className="text-xs text-foreground/70">{tc("disclaimer")}</p>
        </div>
      </div>
    </section>
  );
}

import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { formatPrice } from "@/shared/lib/format";
import { pickLocalized } from "@/shared/lib/localized";
import { getActivePromotions, getProductBySlug } from "../api/catalog";
import { publicImageUrlClient } from "../api/images";
import type { Settings } from "../types";
import { safeQuery } from "@/shared/lib/safe-query";
import { HeroCarousel, type HeroSlide } from "./hero-carousel";

const BANNER_PRODUCTS = {
  offers: "anua-heartleaf-77-soothing-toner",
  shipping: "cosrx-advanced-snail-96-mucin-power-essence",
  consultation: "torriden-dive-in-serum",
} as const;

/**
 * Hero (BRIEF §8.2 #3, redesigned per DECISIONS D-012): a banner carousel built from
 * REAL store facts — the live promotion, the actual free-shipping threshold, the real
 * consultation offer — with the owner's brand video and official packshots.
 * Nothing here is a claim the store can't keep.
 */
export async function Hero({ settings }: { settings: Settings }) {
  const t = await getTranslations("home");
  const locale = (await getLocale()) as Locale;

  const [promotions, offersProduct, shippingProduct, consultProduct] =
    await Promise.all([
      safeQuery(getActivePromotions(), [], "promotions"),
      safeQuery(getProductBySlug(BANNER_PRODUCTS.offers), null, "hero product"),
      safeQuery(
        getProductBySlug(BANNER_PRODUCTS.shipping),
        null,
        "hero product",
      ),
      safeQuery(
        getProductBySlug(BANNER_PRODUCTS.consultation),
        null,
        "hero product",
      ),
    ]);

  const packshot = (p: typeof offersProduct) =>
    p?.images[0]
      ? publicImageUrlClient("product-images", p.images[0].path)
      : null;
  const alt = (p: typeof offersProduct) =>
    p ? pickLocalized(locale, p.nameEn, p.nameAr) : "";

  // Video slide: the shipped brand clip by default, the owner's upload when set in
  // admin → Homepage, or nothing at all (BRIEF §8.2: homepage is owner-controlled).
  const hero = settings.heroMedia;
  const video =
    hero.mode === "none"
      ? null
      : hero.mode === "custom" && hero.videoPath
        ? {
            poster: hero.posterPath
              ? publicImageUrlClient("site-media", hero.posterPath)
              : "/hero/intro-poster.jpg",
            sources: [
              {
                src: publicImageUrlClient("site-media", hero.videoPath),
                type: "video/mp4",
              },
            ],
          }
        : {
            poster: "/hero/intro-poster.jpg",
            sources: [
              { src: "/hero/intro-960.webm", type: "video/webm" },
              { src: "/hero/intro-960.mp4", type: "video/mp4" },
            ],
          };

  const slides: HeroSlide[] = [];
  if (video) {
    slides.push({
      key: "video",
      eyebrow: t("heroEyebrowBrand"),
      title: t("heroTitle"),
      body: t("heroSubtitle"),
      cta: t("heroCta"),
      href: "/shop",
      tone: "blush",
      productImage: null,
      productAlt: "",
      video,
    });
  }

  // Only show the offers banner when an offer is actually live (BRIEF §4.4: real copy).
  if (promotions.length > 0) {
    slides.push({
      key: "offers",
      eyebrow: t("heroEyebrow1"),
      title: t("heroTitle1"),
      body: t("heroBody1"),
      cta: t("heroCta1"),
      href: "/offers",
      tone: "magenta",
      productImage: packshot(offersProduct),
      productAlt: alt(offersProduct),
    });
  }

  if (settings.freeShippingThresholdEgp != null) {
    slides.push({
      key: "shipping",
      eyebrow: t("heroEyebrow2"),
      title: t("heroTitle2", {
        amount: formatPrice(settings.freeShippingThresholdEgp),
      }),
      body: t("heroBody2"),
      cta: t("heroCta2"),
      href: "/shop",
      tone: "blush",
      productImage: packshot(shippingProduct),
      productAlt: alt(shippingProduct),
    });
  }

  slides.push({
    key: "consultation",
    eyebrow: t("heroEyebrow3"),
    title: t("heroTitle3"),
    body: t("heroBody3"),
    cta: t("heroCta3"),
    href: "/consultation",
    tone: "plum",
    productImage: packshot(consultProduct),
    productAlt: alt(consultProduct),
  });

  return <HeroCarousel slides={slides} />;
}

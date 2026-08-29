import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { shippedHeroImage } from "../api/images";
import { SkinReveal } from "./skin-reveal";

/**
 * Hero (BRIEF §8.2 #3, §9): the signature drag-reveal beside the headline.
 * Falls back to the typographic composition only if the asset pipeline has no photo —
 * never to stock filler. Intro uses CSS keyframes (tw-animate) with staggered delays,
 * disabled globally under prefers-reduced-motion.
 */
export async function Hero() {
  const t = await getTranslations("home");
  const tc = await getTranslations("common");
  const photo = shippedHeroImage();

  return (
    <section className="relative overflow-hidden bg-surface-blush">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -end-24 h-72 w-72 rounded-full bg-blush/50"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 -start-16 h-80 w-80 rounded-full bg-blush/30"
      />
      <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:py-16 lg:grid-cols-[1.05fr_0.95fr] lg:py-20">
        <div className="flex flex-col items-start gap-5">
          <h1 className="font-display max-w-2xl text-5xl font-semibold leading-[1.05] motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-3 motion-safe:duration-700 sm:text-6xl lg:text-7xl">
            {t("heroTitle")}
          </h1>
          <p className="max-w-md text-lg text-muted-foreground motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:delay-150 motion-safe:duration-700 motion-safe:fill-mode-both">
            {t("heroSubtitle")}
          </p>
          <Link
            href="/shop"
            className="mt-2 rounded-lg bg-primary px-6 py-3 font-semibold text-primary-foreground shadow-sm transition-all hover:-translate-y-0.5 hover:bg-primary-pressed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:translate-y-0 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:delay-300 motion-safe:duration-700 motion-safe:fill-mode-both"
          >
            {t("heroCta")}
          </Link>
        </div>

        {photo && (
          <div className="motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95 motion-safe:delay-200 motion-safe:duration-700 motion-safe:fill-mode-both">
            <SkinReveal
              src={photo.path}
              mobileSrc={photo.mobilePath}
              alt={t("heroImageAlt")}
              labels={{
                before: t("heroBefore"),
                after: t("heroAfter"),
                illustrative: tc("illustrative"),
                hint: t("heroDragHint"),
                slider: t("heroSlider"),
              }}
            />
          </div>
        )}
      </div>
    </section>
  );
}

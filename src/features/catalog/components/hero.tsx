import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

/**
 * Hero — currently the typographic launch version: display serif on a blush wash,
 * one CTA, zero stock photography. The signature interactive skin-reveal (BRIEF §9,
 * canvas frame sequence with drag handle) replaces the visual half when the media
 * pipeline delivers labeled frames — tracked in docs/DECISIONS.md. No fake imagery
 * ships in the meantime (§0.5).
 */
export async function Hero() {
  const t = await getTranslations("home");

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
      <div className="relative mx-auto flex max-w-6xl flex-col items-start gap-5 px-4 py-16 sm:py-24">
        <h1 className="font-display max-w-2xl text-5xl font-semibold leading-tight sm:text-7xl">
          {t("heroTitle")}
        </h1>
        <p className="max-w-md text-lg text-muted-foreground">
          {t("heroSubtitle")}
        </p>
        <Link
          href="/shop"
          className="mt-2 rounded-lg bg-primary px-6 py-3 font-semibold text-primary-foreground shadow-sm transition-all hover:-translate-y-0.5 hover:bg-primary-pressed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {t("heroCta")}
        </Link>
      </div>
    </section>
  );
}

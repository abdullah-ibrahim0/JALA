import { setRequestLocale } from "next-intl/server";
import { useTranslations } from "next-intl";

/**
 * Home page — placeholder skeleton. Real sections (BRIEF §8.2) land with the
 * storefront slice; this exists so both locales render end-to-end from day one.
 */
export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <HomeContent />;
}

function HomeContent() {
  const t = useTranslations();
  return (
    <main className="mx-auto flex min-h-dvh max-w-6xl flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="font-display text-5xl font-semibold text-primary">
        {t("common.brand")}
      </h1>
      <p className="max-w-md text-muted-foreground">
        {t("metadata.description")}
      </p>
    </main>
  );
}

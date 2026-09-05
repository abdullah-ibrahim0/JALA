import type { Metadata } from "next";
import { siteUrl } from "@/shared/lib/site-url";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { DirectionProvider } from "@/components/ui/direction";
import { Toaster } from "@/components/ui/sonner";
import { localeDirection, routing, type Locale } from "@/i18n/routing";
import { fontVariables } from "@/shared/ui/fonts";
import "../globals.css";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "metadata" });
  return {
    // Without this, every relative URL in metadata (canonicals, Open Graph images)
    // resolves against localhost in a share preview.
    metadataBase: new URL(siteUrl()),
    // `default` is the home page and anything that doesn't title itself; `template`
    // appends the store name to pages that do, so a tab reads "Shop · JALA".
    title: {
      default: t("title"),
      template: `%s · ${t("storeName")}`,
    },
    description: t("description"),
  };
}

/**
 * Storefront root layout. `lang` and `dir` are set here, server-side, from the URL —
 * direction is correct before first paint (BRIEF §13.2). No client-side flipping.
 */
export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const dir = localeDirection[locale as Locale];

  return (
    <html lang={locale} dir={dir} className={fontVariables}>
      <body className="min-h-dvh bg-background text-foreground antialiased">
        <NextIntlClientProvider>
          <DirectionProvider dir={dir}>
            {children}
            <Toaster position="top-center" />
          </DirectionProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}

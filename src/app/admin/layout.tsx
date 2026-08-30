import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { NextIntlClientProvider } from "next-intl";
import { DirectionProvider } from "@/components/ui/direction";
import { Toaster } from "@/components/ui/sonner";
import { localeDirection, type Locale } from "@/i18n/routing";
import { fontVariables } from "@/shared/ui/fonts";
import "../globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin");
  return { title: t("title"), robots: { index: false, follow: false } };
}

/**
 * Admin root layout (BRIEF §11): NOT locale-routed — the locale comes from the
 * NEXT_LOCALE cookie (see src/i18n/request.ts), and `dir` is still set server-side
 * before first paint. Shares fonts/tokens with the storefront; density follows
 * design-system/jala-admin/MASTER.md.
 */
export default async function AdminRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = (await getLocale()) as Locale;
  const dir = localeDirection[locale];

  return (
    <html lang={locale} dir={dir} className={fontVariables}>
      <body
        data-surface="admin"
        className="min-h-dvh bg-background text-foreground antialiased"
      >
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

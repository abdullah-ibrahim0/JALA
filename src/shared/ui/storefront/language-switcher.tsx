"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

/**
 * Switches locale while STAYING on the current page (BRIEF §13.1) — usePathname
 * returns the locale-stripped concrete path, valid for both locales because slugs
 * are shared Latin slugs.
 */
export function LanguageSwitcher() {
  const t = useTranslations("nav");
  const locale = useLocale();
  const pathname = usePathname();
  const other = locale === "ar" ? "en" : "ar";

  return (
    <Link
      href={pathname}
      locale={other}
      className="rounded-md px-2 py-1 text-sm font-semibold text-foreground transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
      // The label shows the OTHER language, in its own script — never letterspaced.
      lang={other}
    >
      {t("language")}
    </Link>
  );
}

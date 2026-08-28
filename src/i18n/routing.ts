import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  // Arabic is the default locale for an Egyptian store (BRIEF §13.1, DECISIONS D-001).
  locales: ["ar", "en"],
  defaultLocale: "ar",
  // Both locales are path-prefixed and indexable; no unprefixed alias.
  localePrefix: "always",
  // Persisted override: the switcher writes this cookie, proxy honors it on /.
  localeCookie: {
    name: "NEXT_LOCALE",
    maxAge: 60 * 60 * 24 * 365,
  },
});

export type Locale = (typeof routing.locales)[number];

export const localeDirection: Record<Locale, "rtl" | "ltr"> = {
  ar: "rtl",
  en: "ltr",
};

import type { Locale } from "@/i18n/routing";

/**
 * Bilingual field resolution (BRIEF §13.10): Arabic falls back to English when
 * empty — never to blank. English never falls back to Arabic.
 */
export function pickLocalized(
  locale: Locale,
  en: string,
  ar: string | null | undefined,
): string {
  if (locale === "ar" && ar && ar.trim().length > 0) return ar;
  return en;
}

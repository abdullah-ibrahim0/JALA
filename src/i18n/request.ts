import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { cookies } from "next/headers";
import { routing } from "./routing";

/**
 * Locale resolution:
 * - Storefront routes live under /[locale] and provide `requestLocale`.
 * - /admin is NOT locale-routed (BRIEF §8.1); it falls back to the NEXT_LOCALE cookie
 *   the language switcher maintains, defaulting to Arabic.
 */
export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  let locale = hasLocale(routing.locales, requested) ? requested : undefined;

  if (!locale) {
    const cookieLocale = (await cookies()).get("NEXT_LOCALE")?.value;
    locale = hasLocale(routing.locales, cookieLocale)
      ? cookieLocale
      : routing.defaultLocale;
  }

  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});

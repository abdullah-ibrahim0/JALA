/**
 * The only place prices, phones, and dates are formatted (BRIEF §13.8, §14.3).
 *
 * Prices are deliberately locale-INDEPENDENT: `LE 1,250` in both Arabic and English,
 * always Latin digits, so on-site prices match WhatsApp messages and payment screenshots
 * exactly. `Intl.NumberFormat('ar-EG')` defaults to Arabic-Indic digits (٠-٩) — that is
 * why this file never calls it without pinning the numbering system.
 */

const priceNumber = new Intl.NumberFormat("en-EG", {
  maximumFractionDigits: 0,
});

const priceNumberWithFractions = new Intl.NumberFormat("en-EG", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** `formatPrice(1250)` → `"LE 1,250"`; non-integer amounts keep two decimals. */
export function formatPrice(amountEgp: number): string {
  const formatter = Number.isInteger(amountEgp)
    ? priceNumber
    : priceNumberWithFractions;
  return `LE ${formatter.format(amountEgp)}`;
}

/** `formatPhone("01012398333")` → `"010 1239 8333"` (display only; storage is bare digits). */
export function formatPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length !== 11) return phone;
  return `${digits.slice(0, 3)} ${digits.slice(3, 7)} ${digits.slice(7)}`;
}

/**
 * Dates localize their words (month names) but keep Latin digits in both locales,
 * consistent with prices.
 */
export function formatDate(date: Date | string, locale: "ar" | "en"): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat(
    locale === "ar" ? "ar-EG-u-nu-latn" : "en-EG",
    { year: "numeric", month: "long", day: "numeric" },
  ).format(d);
}

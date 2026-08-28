/**
 * Egyptian mobile validation — the single source (BRIEF §7.2, §14.3).
 * Accepts paste in any human shape: spaces, dashes, parentheses, `+20` / `0020`
 * prefixes, and Arabic-Indic or Extended (Persian) digits. Normalizes to the
 * canonical 11-digit `01XXXXXXXXX` form used everywhere (DB, WhatsApp links).
 */

const ARABIC_INDIC_ZERO = 0x0660; // ٠
const EXTENDED_ARABIC_INDIC_ZERO = 0x06f0; // ۰

function toLatinDigits(input: string): string {
  return input.replace(/[٠-٩۰-۹]/g, (ch) => {
    const code = ch.charCodeAt(0);
    const digit =
      code >= EXTENDED_ARABIC_INDIC_ZERO
        ? code - EXTENDED_ARABIC_INDIC_ZERO
        : code - ARABIC_INDIC_ZERO;
    return String(digit);
  });
}

const EGYPTIAN_MOBILE = /^01[0125][0-9]{8}$/;

/** Returns the canonical `01XXXXXXXXX` string, or null when it isn't an Egyptian mobile. */
export function normalizeEgyptianMobile(raw: string): string | null {
  let digits = toLatinDigits(raw).replace(/[\s\-().]/g, "");
  if (digits.startsWith("+20")) digits = `0${digits.slice(3)}`;
  else if (digits.startsWith("0020")) digits = `0${digits.slice(4)}`;
  else if (digits.startsWith("20") && digits.length === 12)
    digits = `0${digits.slice(2)}`;
  return EGYPTIAN_MOBILE.test(digits) ? digits : null;
}

export function isValidEgyptianMobile(raw: string): boolean {
  return normalizeEgyptianMobile(raw) !== null;
}

/** `wa.me` deep link for a canonical Egyptian mobile, optionally with a prefilled message. */
export function whatsappLink(canonicalPhone: string, message?: string): string {
  const international = `2${canonicalPhone}`; // 01… → 201…
  const base = `https://wa.me/${international}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

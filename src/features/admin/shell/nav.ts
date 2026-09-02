/**
 * The admin's navigation model: which pages exist, where they live, and which of
 * them earn a bottom tab on a phone.
 *
 * Data only — no icons, no React. Icons are presentation and live with the shell, so
 * this module stays importable from a server component or a test without dragging in
 * the auth server actions or the icon package (the same reason
 * `features/admin/catalog/defaults.ts` exists — DECISIONS).
 */

export interface AdminNavEntry {
  key: string;
  href: string;
}

/** Only routes that exist ship in the nav — no dead links (BRIEF §0.5). */
export const ADMIN_NAV: AdminNavEntry[] = [
  { key: "dashboard", href: "/admin" },
  { key: "orders", href: "/admin/orders" },
  { key: "products", href: "/admin/products" },
  { key: "brands", href: "/admin/brands" },
  { key: "categories", href: "/admin/categories" },
  { key: "offers", href: "/admin/offers" },
  { key: "homepage", href: "/admin/homepage" },
  { key: "shipping", href: "/admin/shipping" },
  { key: "consultations", href: "/admin/consultations" },
  { key: "settings", href: "/admin/settings" },
];

/**
 * The four destinations the owner touches daily, which get a bottom tab on phones.
 * Everything else lives in the "More" drawer: ten cells across a 390px screen give
 * each tab 39px, under the 44px touch minimum, and truncate every label to nothing.
 */
export const MOBILE_PRIMARY = [
  "dashboard",
  "orders",
  "products",
  "consultations",
];

/**
 * The phone UI is the bottom tabs plus the drawer. This is the invariant that broke
 * before: with only a bottom bar, five of ten pages had nowhere to render.
 */
export function mobileReachableKeys(enabledKeys: string[]): string[] {
  const enabled = ADMIN_NAV.filter((i) => enabledKeys.includes(i.key));
  const tabs = enabled.filter((i) => MOBILE_PRIMARY.includes(i.key));
  const drawer = enabled; // the drawer lists every enabled page
  return [...new Set([...tabs, ...drawer].map((i) => i.key))];
}

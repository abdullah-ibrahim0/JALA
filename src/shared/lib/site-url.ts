/**
 * The store's public origin, for absolute URLs in metadata, the sitemap and robots.
 *
 * Preference order: an explicit NEXT_PUBLIC_SITE_URL (set this to the custom domain
 * once there is one), then the URL Vercel injects for the current deployment, then
 * the production fallback. Never a trailing slash.
 */
const FALLBACK = "https://jala-eta.vercel.app";

export function siteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/+$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL;
  if (vercel) return `https://${vercel.replace(/\/+$/, "")}`;
  return FALLBACK;
}

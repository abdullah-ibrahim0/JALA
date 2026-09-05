import createMiddleware from "next-intl/middleware";
import type { NextRequest } from "next/server";
import { routing } from "./i18n/routing";
import {
  updateAdminSession,
  updateStorefrontSession,
} from "./shared/lib/supabase/middleware";

const handleI18nRouting = createMiddleware(routing);

/**
 * Next 16 file convention (middleware.ts → proxy.ts).
 * - /admin/*: refresh the Supabase session and redirect anonymous visitors to login.
 *   The admin is locale-switchable via cookie, not locale-routed (BRIEF §8.1).
 * - Everything else: locale negotiation (cookie → Accept-Language → Arabic default)
 *   and /{locale}/* rewrites, wrapped so a signed-in shopper's session cookie keeps
 *   rotating. Storefront pages stay public — nothing here redirects a guest.
 */
export default async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/admin")) {
    return updateAdminSession(request);
  }
  return updateStorefrontSession(request, handleI18nRouting);
}

export const config = {
  matcher: [
    "/admin/:path*",
    // Everything except: api routes, admin, the Supabase auth callback (its address
    // is baked into emails already sent, so it must not be locale-rewritten), Next
    // internals, and files with extensions.
    "/((?!api|admin|auth|_next|_vercel|.*\\..*).*)",
  ],
};

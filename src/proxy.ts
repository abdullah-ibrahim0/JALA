import createMiddleware from "next-intl/middleware";
import type { NextRequest } from "next/server";
import { routing } from "./i18n/routing";
import { updateAdminSession } from "./shared/lib/supabase/middleware";

const handleI18nRouting = createMiddleware(routing);

/**
 * Next 16 file convention (middleware.ts → proxy.ts).
 * - /admin/*: refresh the Supabase session and redirect anonymous visitors to login.
 *   The admin is locale-switchable via cookie, not locale-routed (BRIEF §8.1).
 * - Everything else: locale negotiation (cookie → Accept-Language → Arabic default)
 *   and /{locale}/* rewrites.
 */
export default async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/admin")) {
    return updateAdminSession(request);
  }
  return handleI18nRouting(request);
}

export const config = {
  matcher: [
    "/admin/:path*",
    // Everything except: api routes, admin, Next internals, and files with extensions.
    "/((?!api|admin|_next|_vercel|.*\\..*).*)",
  ],
};

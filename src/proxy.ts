import createMiddleware from "next-intl/middleware";
import type { NextRequest } from "next/server";
import { routing } from "./i18n/routing";

const handleI18nRouting = createMiddleware(routing);

/**
 * Next 16 file convention (middleware.ts → proxy.ts).
 * Redirects `/` by NEXT_LOCALE cookie, then Accept-Language, then Arabic default,
 * and rewrites /{locale}/* requests. /admin, /api, and static assets are excluded
 * by the matcher — the admin is locale-switchable via cookie, not locale-routed.
 */
export default function proxy(request: NextRequest) {
  return handleI18nRouting(request);
}

export const config = {
  matcher: [
    // Everything except: api routes, admin, Next internals, and files with extensions.
    "/((?!api|admin|_next|_vercel|.*\\..*).*)",
  ],
};

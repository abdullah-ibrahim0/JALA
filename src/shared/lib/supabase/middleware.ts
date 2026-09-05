import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Builds a Supabase client bound to this request's cookies, plus the response those
 * cookies must be written back onto. Refresh tokens rotate, so a request that renews
 * the session has to carry the new cookies out or the shopper is signed out again on
 * the next page.
 */
function bindSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  return { supabase, response: () => response };
}

/**
 * Keeps a signed-in shopper signed in. Storefront pages are public — this only
 * rotates the session cookie so the account page, order history and cart sync see a
 * live session instead of an expired one. No redirects: nothing on the storefront is
 * gated behind an account.
 */
export async function updateStorefrontSession(
  request: NextRequest,
  handle: (request: NextRequest) => Promise<Response> | Response,
) {
  const { supabase, response } = bindSession(request);
  await supabase.auth.getUser();

  const refreshed = response();
  const result = await handle(request);
  // next-intl owns the outgoing response (it may rewrite or redirect); copy the
  // rotated auth cookies onto whatever it produced.
  for (const cookie of refreshed.cookies.getAll()) {
    result.headers.append(
      "set-cookie",
      `${cookie.name}=${cookie.value}; Path=${cookie.path ?? "/"}; SameSite=${
        cookie.sameSite ?? "lax"
      }${cookie.httpOnly ? "; HttpOnly" : ""}${cookie.secure ? "; Secure" : ""}${
        cookie.maxAge != null ? `; Max-Age=${cookie.maxAge}` : ""
      }`,
    );
  }
  return result;
}

/**
 * Refreshes the Supabase session on /admin requests (the proxy runs this) and
 * redirects unauthenticated visitors to the login page. This is UX; the database's
 * RLS policies are the security boundary (BRIEF §11.1).
 */
export async function updateAdminSession(request: NextRequest) {
  const { supabase, response } = bindSession(request);

  // getUser() validates the JWT against Supabase and refreshes it when needed.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;
  const isLogin = pathname === "/admin/login";

  if (!user && !isLogin) {
    const url = request.nextUrl.clone();
    url.pathname = "/admin/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  if (user && isLogin) {
    const url = request.nextUrl.clone();
    url.pathname = "/admin";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response();
}

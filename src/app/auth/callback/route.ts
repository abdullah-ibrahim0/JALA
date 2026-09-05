import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/shared/lib/supabase/server";

/**
 * Turns the link in a Supabase email into a session.
 *
 * Needed whenever "Confirm email" is on in Supabase → Auth → Providers: the link in
 * that email lands here with a `code`, and without this exchange the shopper arrives
 * back on the site still signed out, with no explanation. Also covers password
 * recovery, which uses the same shape.
 *
 * Locale-free on purpose: the address is baked into emails already sent, so it must
 * not move when a shopper switches language. It redirects into the localized app.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  // Supabase puts a failure reason on the query string rather than an HTTP error.
  const authError = searchParams.get("error_description") ?? searchParams.get("error");
  // Only ever redirect within this site — an open redirect here would be a real one.
  const raw = searchParams.get("next") ?? "/account";
  const next = raw.startsWith("/") && !raw.startsWith("//") ? raw : "/account";

  if (authError) {
    return NextResponse.redirect(`${origin}/account?auth=failed`);
  }
  if (!code) {
    return NextResponse.redirect(`${origin}${next}`);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(`${origin}/account?auth=failed`);
  }
  return NextResponse.redirect(`${origin}${next}`);
}

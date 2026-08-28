import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { env } from "@/shared/lib/env";

/**
 * Server Supabase client (RSC / server actions / route handlers). Uses the same
 * publishable key — RLS is the security model. The service-role key never appears
 * in this repo; anything needing it belongs in a Supabase Edge Function.
 */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Called from a Server Component where cookies are read-only — safe to
            // ignore; the proxy/session refresh handles persistence.
          }
        },
      },
    },
  );
}

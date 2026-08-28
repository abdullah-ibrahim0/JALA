import { createBrowserClient } from "@supabase/ssr";
import { env } from "@/shared/lib/env";

/**
 * Browser Supabase client. ONLY feature data-access modules (features/x/api/*) may
 * import this — components never touch it directly (BRIEF §14.2, enforced in CI).
 */
export function createClient() {
  return createBrowserClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}

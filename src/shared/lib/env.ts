import { z } from "zod";

/**
 * Env is parsed once at module load — a missing value crashes the boot with a named
 * error instead of producing a blank page and a network 404 (BRIEF §14.4).
 * Only NEXT_PUBLIC_* values may appear here: this module is importable from the client.
 * The service-role key must never be referenced anywhere in src/.
 */
const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z
    .string()
    .url("NEXT_PUBLIC_SUPABASE_URL must be a valid URL (check .env.local)"),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z
    .string()
    .min(
      1,
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is missing (check .env.local)",
    ),
});

export const env = publicEnvSchema.parse({
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
});

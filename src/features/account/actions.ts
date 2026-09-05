"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/shared/lib/supabase/server";
import { normalizeEgyptianMobile } from "@/shared/lib/phone";

/**
 * Customer auth — email + password (owner's pick, 2026-09-03).
 *
 * Chosen because it needs no external service: no SMS provider to pay for, no OAuth
 * client to register. Signup works the moment the site is deployed. If Supabase's
 * "Confirm email" setting is left on, `signUpAction` reports that the inbox needs
 * checking rather than pretending the account is ready.
 *
 * Errors are returned, never thrown: the form renders them next to the field. Nothing
 * here is a security boundary — RLS is (`own_cart`, `own_saved`, `self_read`).
 */

export type AuthResult =
  | { ok: true; needsEmailConfirmation?: boolean }
  | { ok: false; error: AuthError; field?: "email" | "password" | "fullName" };

export type AuthError =
  | "invalid_email"
  | "weak_password"
  | "invalid_credentials"
  | "email_taken"
  | "rate_limited"
  | "unknown";

const credentials = z.object({
  email: z.string().trim().toLowerCase().email(),
  // Supabase's own floor is 6; asking for 8 costs the shopper nothing and is the
  // difference between a guessable password and a usable one.
  password: z.string().min(8),
});

const signUpInput = credentials.extend({
  fullName: z.string().trim().min(2).max(80),
  phone: z.string().trim().optional(),
});

/** Supabase returns human strings, not codes — map them to something renderable. */
function toAuthError(message: string): AuthError {
  const m = message.toLowerCase();
  if (m.includes("already registered") || m.includes("already been registered")) {
    return "email_taken";
  }
  if (m.includes("invalid login credentials")) return "invalid_credentials";
  if (m.includes("password")) return "weak_password";
  if (m.includes("rate limit") || m.includes("too many")) return "rate_limited";
  if (m.includes("email")) return "invalid_email";
  return "unknown";
}

export async function signUpAction(input: unknown): Promise<AuthResult> {
  const parsed = signUpInput.safeParse(input);
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0];
    return {
      ok: false,
      error: field === "password" ? "weak_password" : "invalid_email",
      field: field === "password" || field === "fullName" ? field : "email",
    };
  }
  const { email, password, fullName, phone } = parsed.data;

  const supabase = await createClient();
  // Where Supabase's confirmation link comes back to. Derived from the request so it
  // is right on localhost, on a Vercel preview and in production without config.
  const host = (await headers()).get("host");
  const proto = host?.startsWith("localhost") ? "http" : "https";

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: host ? `${proto}://${host}/auth/callback` : undefined,
      // Read by the handle_new_user trigger, which writes public.profiles.
      data: {
        full_name: fullName,
        phone: phone ? (normalizeEgyptianMobile(phone) ?? phone) : null,
      },
    },
  });
  if (error) return { ok: false, error: toAuthError(error.message) };

  // With "Confirm email" on, Supabase returns a user but no session.
  const needsEmailConfirmation = Boolean(data.user) && !data.session;
  revalidatePath("/", "layout");
  return { ok: true, needsEmailConfirmation };
}

export async function signInAction(input: unknown): Promise<AuthResult> {
  const parsed = credentials.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "invalid_email", field: "email" };
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { ok: false, error: toAuthError(error.message) };

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function signOutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
}

const profileInput = z.object({
  fullName: z.string().trim().min(2).max(80),
  phone: z.string().trim().optional(),
});

export async function updateProfileAction(
  input: unknown,
): Promise<{ ok: boolean }> {
  const parsed = profileInput.safeParse(input);
  if (!parsed.success) return { ok: false };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false };

  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.fullName,
      phone: parsed.data.phone
        ? (normalizeEgyptianMobile(parsed.data.phone) ?? parsed.data.phone)
        : null,
    })
    .eq("id", user.id);
  if (error) return { ok: false };

  revalidatePath("/", "layout");
  return { ok: true };
}

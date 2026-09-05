import { z } from "zod";
import { createClient } from "@/shared/lib/supabase/server";

export interface CustomerSession {
  userId: string;
  email: string | null;
  fullName: string | null;
  phone: string | null;
}

const profileRow = z.object({
  full_name: z.string().nullable(),
  phone: z.string().nullable(),
});

/**
 * The signed-in shopper, or null for a guest.
 *
 * Unlike `getStaffSession`, this does NOT reject by role — a staff member shopping on
 * the storefront is still a customer here. Nothing on the storefront is gated behind
 * this; it only decides whether the account page shows a form or a profile, and
 * whether the cart and wishlist sync to the database. Guests keep working exactly as
 * before, in localStorage.
 */
export async function getCustomerSession(): Promise<CustomerSession | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from("profiles")
    .select("full_name, phone")
    .eq("id", user.id)
    .maybeSingle();

  // The profile row is created by a trigger on signup, but never block the session
  // on it — a missing row should degrade to "signed in, no name", not "signed out".
  const profile = data ? profileRow.safeParse(data) : null;

  return {
    userId: user.id,
    email: user.email ?? null,
    fullName: profile?.success ? profile.data.full_name : null,
    phone: profile?.success ? profile.data.phone : null,
  };
}

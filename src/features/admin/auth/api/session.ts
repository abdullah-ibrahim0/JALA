import { z } from "zod";
import { createClient } from "@/shared/lib/supabase/server";

export type StaffRole = "staff" | "admin";

export interface StaffSession {
  userId: string;
  email: string | null;
  fullName: string | null;
  role: StaffRole;
}

const profileRow = z.object({
  full_name: z.string().nullable(),
  role: z.enum(["customer", "staff", "admin"]),
});

/**
 * Resolves the signed-in user's profile role (server side). Returns null for anonymous
 * visitors AND for customers — the admin is staff/admin only. The database enforces the
 * same rule through RLS; this only decides what to render.
 */
export async function getStaffSession(): Promise<StaffSession | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from("profiles")
    .select("full_name, role")
    .eq("id", user.id)
    .maybeSingle();
  if (error || !data) return null;
  const profile = profileRow.parse(data);
  if (profile.role === "customer") return null;

  return {
    userId: user.id,
    email: user.email ?? null,
    fullName: profile.full_name,
    role: profile.role,
  };
}

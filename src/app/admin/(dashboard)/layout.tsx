import { redirect } from "next/navigation";
import { getStaffSession } from "@/features/admin/auth/api/session";
import { AdminShell } from "@/features/admin/shell/components/admin-shell";

/** Routes that exist in this build — the nav only shows these (extended per slice). */
const ENABLED = [
  "dashboard",
  "orders",
  "products",
  "brands",
  "categories",
  "offers",
  "homepage",
  "shipping",
  "consultations",
  "settings",
];

/**
 * Server-side role guard for every admin page (UX). A customer account that signs in
 * is sent to the login page with an explanation; RLS would reject its queries anyway.
 */
export default async function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getStaffSession();
  if (!session) redirect("/admin/login?reason=role");

  return (
    <AdminShell
      userLabel={session.fullName ?? session.email ?? ""}
      enabledKeys={ENABLED}
    >
      {children}
    </AdminShell>
  );
}

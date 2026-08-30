import { getTranslations } from "next-intl/server";
import { listAdminZones } from "@/features/admin/site/api/site-admin";
import { ShippingTable } from "@/features/admin/site/components/shipping-table";

export default async function AdminShippingPage() {
  const t = await getTranslations("admin.shipping");
  const zones = await listAdminZones();
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4">
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      <ShippingTable zones={zones} />
    </div>
  );
}

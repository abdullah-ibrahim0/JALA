import { getTranslations } from "next-intl/server";
import { listAdminBrands } from "@/features/admin/catalog/api/catalog-admin";
import { BrandManager } from "@/features/admin/catalog/components/brand-manager";

export default async function AdminBrandsPage() {
  const t = await getTranslations("admin.brands");
  const brands = await listAdminBrands();
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4">
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      <BrandManager brands={brands} />
    </div>
  );
}

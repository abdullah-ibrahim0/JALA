import { getTranslations } from "next-intl/server";
import { listAdminCategories } from "@/features/admin/catalog/api/catalog-admin";
import { CategoryManager } from "@/features/admin/catalog/components/category-manager";

export default async function AdminCategoriesPage() {
  const t = await getTranslations("admin.categories");
  const categories = await listAdminCategories();
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4">
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      <CategoryManager categories={categories} />
    </div>
  );
}

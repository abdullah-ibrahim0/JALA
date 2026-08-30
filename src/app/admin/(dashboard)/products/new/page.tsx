import { getTranslations } from "next-intl/server";
import {
  listAdminBrands,
  listAdminCategories,
} from "@/features/admin/catalog/api/catalog-admin";
import { ProductForm } from "@/features/admin/catalog/components/product-form";
import { emptyProduct } from "@/features/admin/catalog/defaults";

export default async function NewProductPage() {
  const t = await getTranslations("admin.products");
  const [brands, categories] = await Promise.all([
    listAdminBrands(),
    listAdminCategories(),
  ]);
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4">
      <h1 className="text-2xl font-bold">{t("new")}</h1>
      <ProductForm
        initial={emptyProduct()}
        brands={brands.map((b) => ({ id: b.id, label: b.nameEn }))}
        categories={categories.map((c) => ({ id: c.id, label: c.nameEn }))}
      />
    </div>
  );
}

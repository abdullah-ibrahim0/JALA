import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ArrowSquareOut } from "@phosphor-icons/react/dist/ssr";
import {
  getAdminProduct,
  listAdminBrands,
  listAdminCategories,
} from "@/features/admin/catalog/api/catalog-admin";
import { ProductForm } from "@/features/admin/catalog/components/product-form";

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const t = await getTranslations("admin.products");
  const [product, brands, categories] = await Promise.all([
    getAdminProduct(id),
    listAdminBrands(),
    listAdminCategories(),
  ]);
  if (!product) notFound();

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold" dir="ltr">
          {product.nameEn}
        </h1>
        <Link
          href={`/en/p/${product.slug}`}
          target="_blank"
          className="flex items-center gap-1.5 text-sm font-semibold text-magenta hover:underline"
        >
          {t("viewInStore")}
          <ArrowSquareOut size={14} aria-hidden="true" />
        </Link>
      </div>
      <ProductForm
        initial={product}
        brands={brands.map((b) => ({ id: b.id, label: b.nameEn }))}
        categories={categories.map((c) => ({ id: c.id, label: c.nameEn }))}
      />
    </div>
  );
}

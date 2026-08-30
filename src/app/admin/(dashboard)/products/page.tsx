import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { MagnifyingGlass, Plus } from "@phosphor-icons/react/dist/ssr";
import { listAdminProducts } from "@/features/admin/catalog/api/catalog-admin";
import { ProductsTable } from "@/features/admin/catalog/components/products-table";

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : undefined;
  const t = await getTranslations("admin.products");
  const tCommon = await getTranslations("admin.common");
  const products = await listAdminProducts(q);

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <div className="flex gap-2">
          <Link
            href="/admin/products/bulk"
            className="flex h-10 items-center rounded-full bg-card px-4 text-sm font-semibold shadow-sm hover:bg-accent"
          >
            {t("bulk")}
          </Link>
          <Link
            href="/admin/products/new"
            className="flex h-10 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground"
          >
            <Plus size={16} aria-hidden="true" />
            {t("new")}
          </Link>
        </div>
      </div>
      <form
        className="flex gap-2 rounded-2xl bg-card p-3 shadow-sm"
        action="/admin/products"
        method="get"
      >
        <label className="relative min-w-0 flex-1">
          <MagnifyingGlass
            size={16}
            aria-hidden="true"
            className="absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="search"
            name="q"
            defaultValue={q ?? ""}
            placeholder={t("searchPlaceholder")}
            aria-label={tCommon("search")}
            className="h-10 w-full rounded-full border border-input bg-background ps-9 pe-3 text-sm outline-none focus:border-magenta [&::-webkit-search-cancel-button]:appearance-none"
          />
        </label>
        <button
          type="submit"
          className="h-10 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground"
        >
          {tCommon("search")}
        </button>
      </form>
      <ProductsTable products={products} />
    </div>
  );
}

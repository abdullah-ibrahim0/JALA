import { getTranslations } from "next-intl/server";
import { listVariantsForBulk } from "@/features/admin/catalog/api/catalog-admin";
import { BulkEditor } from "@/features/admin/catalog/components/bulk-editor";

export default async function BulkPricePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : undefined;
  const t = await getTranslations("admin.products");
  const tCommon = await getTranslations("admin.common");
  const rows = await listVariantsForBulk(q);
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4">
      <div>
        <h1 className="text-2xl font-bold">{t("bulkTitle")}</h1>
        <p className="text-sm text-muted-foreground">{t("bulkHint")}</p>
      </div>
      <form className="flex gap-2" action="/admin/products/bulk" method="get">
        <input
          type="search"
          name="q"
          defaultValue={q ?? ""}
          placeholder={t("searchPlaceholder")}
          aria-label={tCommon("search")}
          className="h-10 flex-1 rounded-full border border-input bg-card px-4 text-sm outline-none focus:border-magenta"
        />
        <button
          type="submit"
          className="h-10 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground"
        >
          {tCommon("search")}
        </button>
      </form>
      <BulkEditor rows={rows} />
    </div>
  );
}

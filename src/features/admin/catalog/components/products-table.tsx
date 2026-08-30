"use client";

import Link from "next/link";
import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { publicImageUrlClient } from "@/features/catalog/api/images";
import { formatPrice } from "@/shared/lib/format";
import { setProductActiveAction } from "../actions";
import type { AdminProductRow } from "../api/catalog-admin";

export function ProductsTable({ products }: { products: AdminProductRow[] }) {
  const t = useTranslations("admin.products");
  const tCommon = useTranslations("admin.common");
  const [pending, startTransition] = useTransition();

  function toggle(p: AdminProductRow) {
    startTransition(async () => {
      const r = await setProductActiveAction(p.id, !p.active);
      if (r.ok) toast.success(tCommon("saved"));
      else toast.error(tCommon("error"));
    });
  }

  if (products.length === 0) {
    return (
      <div className="rounded-2xl bg-card px-6 py-14 text-center shadow-sm">
        <p className="font-semibold">{t("empty")}</p>
        <p className="mt-1 text-sm text-muted-foreground">{t("emptyHint")}</p>
      </div>
    );
  }

  return (
    <ul className="flex flex-col gap-2">
      {products.map((p) => (
        <li
          key={p.id}
          className="flex items-center gap-3 rounded-2xl bg-card p-3 shadow-sm"
        >
          <div className="size-14 shrink-0 overflow-hidden rounded-xl bg-white">
            {p.imagePath && (
              // eslint-disable-next-line @next/next/no-img-element -- bucket preview
              <img
                src={publicImageUrlClient("product-images", p.imagePath)}
                alt=""
                className="h-full w-full object-contain"
                loading="lazy"
              />
            )}
          </div>
          <Link href={`/admin/products/${p.id}`} className="min-w-0 flex-1">
            <p className="truncate font-semibold" dir="ltr">
              {p.nameEn}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {p.brandName}
              {" · "}
              {p.categoryName}
              {" · "}
              <span className="price">
                {t("variantCount", { count: p.variantCount })}
              </span>
            </p>
            <div className="mt-1 flex flex-wrap gap-1">
              <Badge variant={p.active ? "default" : "outline"}>
                {p.active ? t("active") : t("inactive")}
              </Badge>
              {p.missingArabic && (
                <Badge
                  className="border-amber-300 bg-amber-100 text-amber-900"
                  variant="outline"
                >
                  {tCommon("missingArabic")}
                </Badge>
              )}
              {p.totalStock === 0 && (
                <Badge variant="destructive">{t("outOfStock")}</Badge>
              )}
            </div>
          </Link>
          <div className="hidden flex-col items-end text-sm sm:flex">
            <span className="price font-semibold">
              {formatPrice(p.minPrice)}
            </span>
            <span className="price text-xs text-muted-foreground">
              {t("stockCount", { count: p.totalStock })}
            </span>
          </div>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={pending}
            onClick={() => toggle(p)}
          >
            {p.active ? t("inactive") : t("active")}
          </Button>
        </li>
      ))}
    </ul>
  );
}

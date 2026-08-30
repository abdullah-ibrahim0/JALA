"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { bulkUpdateVariantsAction } from "../actions";
import type { BulkVariantRow } from "../api/catalog-admin";

type Edit = {
  priceEgp: number;
  compareAtPriceEgp: number | null;
  stockQty: number;
};

/** Spreadsheet-style price/stock editor (BRIEF §11.2 "bulk price/stock update"). */
export function BulkEditor({ rows }: { rows: BulkVariantRow[] }) {
  const t = useTranslations("admin.products");
  const tCommon = useTranslations("admin.common");
  const router = useRouter();
  const [edits, setEdits] = useState<Record<string, Edit>>({});
  const [percent, setPercent] = useState("");
  const [pending, startTransition] = useTransition();

  const current = (r: BulkVariantRow): Edit =>
    edits[r.variantId] ?? {
      priceEgp: r.priceEgp,
      compareAtPriceEgp: r.compareAtPriceEgp,
      stockQty: r.stockQty,
    };
  const changed = rows.filter((r) => {
    const e = edits[r.variantId];
    return (
      e &&
      (e.priceEgp !== r.priceEgp ||
        e.compareAtPriceEgp !== r.compareAtPriceEgp ||
        e.stockQty !== r.stockQty)
    );
  });

  const update = (r: BulkVariantRow, patch: Partial<Edit>) =>
    setEdits((prev) => ({
      ...prev,
      [r.variantId]: { ...current(r), ...patch },
    }));

  function applyPercent() {
    const pct = Number(percent);
    if (!Number.isFinite(pct) || pct === 0) return;
    setEdits((prev) => {
      const next = { ...prev };
      for (const r of rows) {
        const c = next[r.variantId] ?? current(r);
        next[r.variantId] = {
          ...c,
          priceEgp: Math.max(0, Math.round(c.priceEgp * (1 + pct / 100))),
        };
      }
      return next;
    });
  }

  function save() {
    if (changed.length === 0) {
      toast(t("bulkNothing"));
      return;
    }
    startTransition(async () => {
      const res = await bulkUpdateVariantsAction(
        changed.map((r) => ({ variantId: r.variantId, ...current(r) })),
      );
      if (res.error) toast.error(tCommon("error"));
      else {
        toast.success(t("bulkSaved", { count: res.updated }));
        setEdits({});
        router.refresh();
      }
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3 rounded-2xl bg-card p-3 shadow-sm">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-semibold">{t("applyPercent")}</span>
          <div className="flex gap-2">
            <Input
              type="number"
              step={1}
              value={percent}
              onChange={(e) => setPercent(e.target.value)}
              className="w-28"
              inputMode="numeric"
              dir="ltr"
            />
            <Button type="button" variant="secondary" onClick={applyPercent}>
              {t("apply")}
            </Button>
          </div>
          <span className="text-xs text-muted-foreground">
            {t("applyPercentHint")}
          </span>
        </label>
        <div className="ms-auto flex items-center gap-3">
          <span className="price text-sm text-muted-foreground">
            {t("bulkChanged", { count: changed.length })}
          </span>
          <Button
            type="button"
            disabled={pending || changed.length === 0}
            onClick={save}
          >
            {pending ? tCommon("saving") : tCommon("save")}
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl bg-card shadow-sm">
        <table className="w-full text-sm">
          <thead className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            <tr className="border-b border-border">
              <th className="p-3 text-start">{t("colProduct")}</th>
              <th className="p-3 text-start">{t("variantLabel")}</th>
              <th className="p-3 text-start">{t("price")}</th>
              <th className="p-3 text-start">{t("compareAt")}</th>
              <th className="p-3 text-start">{t("stock")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((r) => {
              const c = current(r);
              const isChanged = changed.includes(r);
              return (
                <tr
                  key={r.variantId}
                  className={isChanged ? "bg-secondary/60" : undefined}
                >
                  <td className="p-2">
                    <p className="font-medium" dir="ltr">
                      {r.productNameEn}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {r.brandName}
                    </p>
                  </td>
                  <td className="p-2" dir="ltr">
                    {r.labelEn}
                  </td>
                  <td className="p-2">
                    <Input
                      type="number"
                      min={0}
                      step={1}
                      inputMode="numeric"
                      dir="ltr"
                      className="h-9 w-28"
                      value={c.priceEgp}
                      onChange={(e) =>
                        update(r, { priceEgp: Number(e.target.value) })
                      }
                      aria-label={t("price")}
                    />
                  </td>
                  <td className="p-2">
                    <Input
                      type="number"
                      min={0}
                      step={1}
                      inputMode="numeric"
                      dir="ltr"
                      className="h-9 w-28"
                      value={c.compareAtPriceEgp ?? ""}
                      onChange={(e) =>
                        update(r, {
                          compareAtPriceEgp: e.target.value
                            ? Number(e.target.value)
                            : null,
                        })
                      }
                      aria-label={t("compareAt")}
                    />
                  </td>
                  <td className="p-2">
                    <Input
                      type="number"
                      min={0}
                      step={1}
                      inputMode="numeric"
                      dir="ltr"
                      className="h-9 w-24"
                      value={c.stockQty}
                      onChange={(e) =>
                        update(r, { stockQty: Number(e.target.value) })
                      }
                      aria-label={t("stock")}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

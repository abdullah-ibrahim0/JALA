"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import type { Locale } from "@/i18n/routing";
import { pickLocalized } from "@/shared/lib/localized";
import { saveZonesAction } from "../actions";
import type { AdminZoneInput, AdminZoneRow } from "../api/site-admin";

/** Shipping zones grid (BRIEF §6.1): fee, COD fee, ETA and on/off per governorate. */
export function ShippingTable({ zones }: { zones: AdminZoneRow[] }) {
  const t = useTranslations("admin.shipping");
  const tCommon = useTranslations("admin.common");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const [edits, setEdits] = useState<Record<string, AdminZoneInput>>({});
  const [pending, startTransition] = useTransition();

  const current = (z: AdminZoneRow): AdminZoneInput =>
    edits[z.id] ?? {
      id: z.id,
      feeEgp: z.feeEgp,
      codFeeEgp: z.codFeeEgp,
      etaDaysMin: z.etaDaysMin,
      etaDaysMax: z.etaDaysMax,
      active: z.active,
    };
  const changed = zones.filter((z) => {
    const e = edits[z.id];
    return (
      e &&
      (e.feeEgp !== z.feeEgp ||
        e.codFeeEgp !== z.codFeeEgp ||
        e.etaDaysMin !== z.etaDaysMin ||
        e.etaDaysMax !== z.etaDaysMax ||
        e.active !== z.active)
    );
  });
  const update = (z: AdminZoneRow, patch: Partial<AdminZoneInput>) =>
    setEdits((p) => ({ ...p, [z.id]: { ...current(z), ...patch } }));

  function save() {
    if (changed.length === 0) {
      toast(t("nothing"));
      return;
    }
    startTransition(async () => {
      const r = await saveZonesAction(changed.map(current));
      if (r.error)
        toast.error(r.error === "eta" ? t("etaError") : tCommon("error"));
      else {
        toast.success(t("saved", { count: r.updated }));
        setEdits({});
        router.refresh();
      }
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-card p-3 shadow-sm">
        <p className="text-sm text-muted-foreground">{t("hint")}</p>
        <Button
          type="button"
          disabled={pending || changed.length === 0}
          onClick={save}
        >
          {pending ? tCommon("saving") : tCommon("save")}
        </Button>
      </div>
      <div className="overflow-x-auto rounded-2xl bg-card shadow-sm">
        <table className="w-full text-sm">
          <thead className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            <tr className="border-b border-border">
              <th className="p-3 text-start">{t("colZone")}</th>
              <th className="p-3 text-start">{t("colFee")}</th>
              <th className="p-3 text-start">{t("colCod")}</th>
              <th className="p-3 text-start">{t("colEta")}</th>
              <th className="p-3 text-start">{t("colActive")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {zones.map((z) => {
              const c = current(z);
              return (
                <tr
                  key={z.id}
                  className={
                    changed.includes(z)
                      ? "bg-secondary/60"
                      : c.active
                        ? undefined
                        : "opacity-60"
                  }
                >
                  <td className="p-2 font-medium">
                    {pickLocalized(locale, z.nameEn, z.nameAr)}
                  </td>
                  <td className="p-2">
                    <Input
                      dir="ltr"
                      type="number"
                      min={0}
                      step={1}
                      inputMode="numeric"
                      className="h-9 w-24"
                      value={c.feeEgp}
                      onChange={(e) =>
                        update(z, { feeEgp: Number(e.target.value) })
                      }
                      aria-label={t("colFee")}
                    />
                  </td>
                  <td className="p-2">
                    <Input
                      dir="ltr"
                      type="number"
                      min={0}
                      step={1}
                      inputMode="numeric"
                      className="h-9 w-24"
                      value={c.codFeeEgp}
                      onChange={(e) =>
                        update(z, { codFeeEgp: Number(e.target.value) })
                      }
                      aria-label={t("colCod")}
                    />
                  </td>
                  <td className="p-2">
                    <div className="flex items-center gap-1" dir="ltr">
                      <Input
                        type="number"
                        min={0}
                        step={1}
                        inputMode="numeric"
                        className="h-9 w-16"
                        value={c.etaDaysMin}
                        onChange={(e) =>
                          update(z, { etaDaysMin: Number(e.target.value) })
                        }
                        aria-label={t("colEta")}
                      />
                      <span aria-hidden="true">{"–"}</span>
                      <Input
                        type="number"
                        min={0}
                        step={1}
                        inputMode="numeric"
                        className="h-9 w-16"
                        value={c.etaDaysMax}
                        onChange={(e) =>
                          update(z, { etaDaysMax: Number(e.target.value) })
                        }
                        aria-label={t("colEta")}
                      />
                    </div>
                  </td>
                  <td className="p-2">
                    <Checkbox
                      checked={c.active}
                      onCheckedChange={(on) =>
                        update(z, { active: on === true })
                      }
                      aria-label={t("colActive")}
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

"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { saveSettingsAction } from "../actions";
import type { AdminSettingsInput } from "../api/site-admin";

/** Store settings (BRIEF §6.1): contact, payment wallets, COD fee, free-shipping threshold, announcement. */
export function SettingsForm({ initial }: { initial: AdminSettingsInput }) {
  const t = useTranslations("admin.settings");
  const tCommon = useTranslations("admin.common");
  const router = useRouter();
  const [s, setS] = useState<AdminSettingsInput>(initial);
  const [errorField, setErrorField] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const set = <K extends keyof AdminSettingsInput>(
    k: K,
    v: AdminSettingsInput[K],
  ) => setS((p) => ({ ...p, [k]: v }));
  const err = (f: string) =>
    errorField?.startsWith(f)
      ? "border-destructive ring-1 ring-destructive"
      : "";

  function save() {
    setErrorField(null);
    startTransition(async () => {
      const r = await saveSettingsAction({
        ...s,
        walletNumbers: s.walletNumbers.map((w) => w.trim()).filter(Boolean),
      });
      if (r.ok) {
        toast.success(t("saved"));
        router.refresh();
      } else {
        setErrorField(r.field ?? null);
        toast.error(tCommon("error"));
      }
    });
  }

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <Card title={t("store")}>
        <F label={t("storeNameEn")}>
          <Input
            dir="ltr"
            value={s.storeNameEn}
            required
            className={err("storeNameEn")}
            onChange={(e) => set("storeNameEn", e.target.value)}
          />
        </F>
        <F label={t("storeNameAr")}>
          <Input
            dir="rtl"
            value={s.storeNameAr}
            required
            className={err("storeNameAr")}
            onChange={(e) => set("storeNameAr", e.target.value)}
          />
        </F>
      </Card>
      <Card title={t("contact")}>
        <F label={t("whatsapp")}>
          <Input
            dir="ltr"
            inputMode="tel"
            value={s.whatsappNumber ?? ""}
            onChange={(e) => set("whatsappNumber", e.target.value || null)}
          />
        </F>
        <F label={t("consultationPhone")}>
          <Input
            dir="ltr"
            inputMode="tel"
            value={s.consultationPhone ?? ""}
            onChange={(e) => set("consultationPhone", e.target.value || null)}
          />
        </F>
      </Card>
      <Card title={t("payment")}>
        <F label={t("instapay")}>
          <Input
            dir="ltr"
            value={s.instapayHandle ?? ""}
            onChange={(e) => set("instapayHandle", e.target.value || null)}
          />
        </F>
        <F label={t("codFee")} hint={t("codFeeHint")}>
          <Input
            dir="ltr"
            type="number"
            min={0}
            step={1}
            inputMode="numeric"
            value={s.codFeeEgp}
            className={err("codFeeEgp")}
            onChange={(e) => set("codFeeEgp", Number(e.target.value))}
          />
        </F>
        <F label={t("wallets")} hint={t("walletsHint")}>
          <Textarea
            dir="ltr"
            rows={3}
            value={s.walletNumbers.join("\n")}
            onChange={(e) => set("walletNumbers", e.target.value.split("\n"))}
          />
        </F>
      </Card>
      <Card title={t("shipping")}>
        <F label={t("freeThreshold")} hint={t("freeThresholdHint")}>
          <Input
            dir="ltr"
            type="number"
            min={0}
            step={1}
            inputMode="numeric"
            value={s.freeShippingThresholdEgp ?? ""}
            onChange={(e) =>
              set(
                "freeShippingThresholdEgp",
                e.target.value ? Number(e.target.value) : null,
              )
            }
          />
        </F>
      </Card>
      <Card title={t("announcement")}>
        <F label={t("announcementEn")}>
          <Input
            dir="ltr"
            value={s.announcementEn ?? ""}
            onChange={(e) => set("announcementEn", e.target.value || null)}
          />
        </F>
        <F label={t("announcementAr")} hint={t("announcementHint")}>
          <Input
            dir="rtl"
            value={s.announcementAr ?? ""}
            onChange={(e) => set("announcementAr", e.target.value || null)}
          />
        </F>
      </Card>
      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? tCommon("saving") : tCommon("save")}
        </Button>
      </div>
    </form>
  );
}

function Card({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl bg-card p-4 shadow-sm">
      <h2 className="mb-3 font-semibold">{title}</h2>
      <div className="grid gap-4 md:grid-cols-2">{children}</div>
    </section>
  );
}

function F({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label className="text-sm font-semibold">{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

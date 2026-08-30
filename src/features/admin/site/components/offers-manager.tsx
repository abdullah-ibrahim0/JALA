"use client";

import { Plus } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Locale } from "@/i18n/routing";
import { formatDate, formatPrice } from "@/shared/lib/format";
import { computeEffectivePrice } from "@/shared/lib/pricing";
import { toPricingPromotion } from "../pricing-preview";
import {
  deletePromotionAction,
  savePromotionAction,
  setPromotionActiveAction,
} from "../actions";
import {
  type AdminPromotionInput,
  type AdminPromotionRow,
  type PreviewSample,
  type TargetOptions,
} from "../api/site-admin";

const emptyPromotion = (): AdminPromotionInput => ({
  name: "",
  type: "percent",
  value: 10,
  scope: "all",
  targetId: null,
  badgeEn: null,
  badgeAr: null,
  startsAt: null,
  endsAt: null,
  active: false,
});

/** datetime-local ⇄ ISO */
const toLocalInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : null);

function status(
  p: AdminPromotionRow,
  now: Date,
): "live" | "scheduled" | "expired" | "paused" {
  if (!p.active) return "paused";
  if (p.startsAt && new Date(p.startsAt) > now) return "scheduled";
  if (p.endsAt && new Date(p.endsAt) < now) return "expired";
  return "live";
}

/**
 * Offers builder with live preview (BRIEF §11.2): the draft is run through the SAME
 * pricing function the storefront uses, so what the owner sees is what customers pay.
 */
export function OffersManager({
  promotions,
  targets,
  samples,
}: {
  promotions: AdminPromotionRow[];
  targets: TargetOptions;
  samples: PreviewSample[];
}) {
  const t = useTranslations("admin.offers");
  const tCommon = useTranslations("admin.common");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const [editing, setEditing] = useState<AdminPromotionInput | null>(null);
  const [errorField, setErrorField] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const now = new Date();

  const set = <K extends keyof AdminPromotionInput>(
    k: K,
    v: AdminPromotionInput[K],
  ) => setEditing((p) => (p ? { ...p, [k]: v } : p));

  function save() {
    if (!editing) return;
    setErrorField(null);
    startTransition(async () => {
      const r = await savePromotionAction(editing);
      if (r.ok) {
        toast.success(t("saved"));
        setEditing(null);
        router.refresh();
      } else {
        setErrorField(r.field ?? null);
        toast.error(tCommon("error"));
      }
    });
  }

  function toggle(p: AdminPromotionRow) {
    startTransition(async () => {
      const r = await setPromotionActiveAction(p.id, !p.active);
      if (r.ok) router.refresh();
      else toast.error(tCommon("error"));
    });
  }

  function remove(id: string) {
    if (!window.confirm(t("confirmDelete"))) return;
    startTransition(async () => {
      const r = await deletePromotionAction(id);
      if (r.ok) {
        toast.success(t("deleted"));
        setEditing(null);
        router.refresh();
      } else toast.error(tCommon("error"));
    });
  }

  // Live preview: which samples the draft touches, and their new prices.
  const draftPromo = editing
    ? toPricingPromotion({
        ...editing,
        active: true,
        startsAt: null,
        endsAt: null,
      })
    : null;
  const affected = draftPromo
    ? samples
        .map((s) => ({
          s,
          price: computeEffectivePrice(
            { priceEgp: s.priceEgp, compareAtPriceEgp: s.compareAtPriceEgp },
            { id: s.id, brandId: s.brandId, categoryId: s.categoryId },
            [draftPromo],
          ),
        }))
        .filter((x) => x.price.appliedPromotionId === draftPromo.id)
    : [];

  const targetList =
    editing?.scope === "product"
      ? targets.products
      : editing?.scope === "brand"
        ? targets.brands
        : editing?.scope === "category"
          ? targets.categories
          : [];
  const err = (f: string) =>
    errorField === f ? "border-destructive ring-1 ring-destructive" : "";

  return (
    <div className="flex flex-col gap-3">
      <div className="flex justify-end">
        <Button
          type="button"
          className="gap-2"
          onClick={() => setEditing(emptyPromotion())}
        >
          <Plus size={16} aria-hidden="true" />
          {t("new")}
        </Button>
      </div>

      {promotions.length === 0 ? (
        <div className="rounded-2xl bg-card px-6 py-14 text-center shadow-sm">
          <p className="font-semibold">{t("empty")}</p>
          <p className="mt-1 text-sm text-muted-foreground">{t("emptyHint")}</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {promotions.map((p) => {
            const st = status(p, now);
            return (
              <li
                key={p.id}
                className="flex flex-wrap items-center gap-3 rounded-2xl bg-card p-3 shadow-sm"
              >
                <button
                  type="button"
                  onClick={() => setEditing(p)}
                  className="min-w-0 flex-1 text-start"
                >
                  <p className="font-semibold">{p.name}</p>
                  <p className="text-sm text-muted-foreground">
                    <span className="price font-semibold text-magenta">
                      {p.type === "percent"
                        ? `${p.value}%`
                        : formatPrice(p.value)}
                    </span>
                    {" · "}
                    {p.scope === "all"
                      ? t("scopeAll")
                      : (p.targetLabel ??
                        t(
                          `scope${p.scope[0].toUpperCase()}${p.scope.slice(1)}` as "scopeProduct",
                        ))}
                    {p.endsAt && (
                      <>
                        {" · "}
                        {t("endsAt")} {formatDate(p.endsAt, locale)}
                      </>
                    )}
                  </p>
                </button>
                <Badge
                  variant={st === "live" ? "default" : "outline"}
                  className={
                    st === "live"
                      ? "bg-emerald-600"
                      : st === "expired"
                        ? "text-destructive"
                        : undefined
                  }
                >
                  {t(st)}
                </Badge>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={pending}
                  onClick={() => toggle(p)}
                >
                  {t("toggle")}
                </Button>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
      >
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{editing?.id ? t("edit") : t("new")}</DialogTitle>
          </DialogHeader>
          {editing && (
            <form
              className="grid gap-5 md:grid-cols-[1fr_minmax(0,18rem)]"
              onSubmit={(e) => {
                e.preventDefault();
                save();
              }}
            >
              <div className="flex flex-col gap-4">
                <L label={t("name")} hint={t("nameHint")}>
                  <Input
                    value={editing.name}
                    required
                    className={err("name")}
                    onChange={(e) => set("name", e.target.value)}
                  />
                </L>
                <div className="grid grid-cols-2 gap-3">
                  <L label={t("type")}>
                    <Select
                      value={editing.type}
                      onValueChange={(v) =>
                        set("type", v as "percent" | "fixed")
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="percent">{t("percent")}</SelectItem>
                        <SelectItem value="fixed">{t("fixed")}</SelectItem>
                      </SelectContent>
                    </Select>
                  </L>
                  <L label={t("value")}>
                    <Input
                      type="number"
                      min={1}
                      max={editing.type === "percent" ? 100 : undefined}
                      step={1}
                      inputMode="numeric"
                      dir="ltr"
                      className={err("value")}
                      value={editing.value}
                      onChange={(e) => set("value", Number(e.target.value))}
                      required
                    />
                  </L>
                  <L label={t("scope")}>
                    <Select
                      value={editing.scope}
                      onValueChange={(v) => {
                        set("scope", v as AdminPromotionInput["scope"]);
                        set("targetId", null);
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">{t("scopeAll")}</SelectItem>
                        <SelectItem value="product">
                          {t("scopeProduct")}
                        </SelectItem>
                        <SelectItem value="brand">{t("scopeBrand")}</SelectItem>
                        <SelectItem value="category">
                          {t("scopeCategory")}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </L>
                  {editing.scope !== "all" && (
                    <L label={t("target")}>
                      <Select
                        value={editing.targetId ?? ""}
                        onValueChange={(v) => set("targetId", v)}
                      >
                        <SelectTrigger className={err("targetId")}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {targetList.map((o) => (
                            <SelectItem key={o.id} value={o.id}>
                              {o.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </L>
                  )}
                  <L label={t("badgeEn")}>
                    <Input
                      dir="ltr"
                      value={editing.badgeEn ?? ""}
                      onChange={(e) => set("badgeEn", e.target.value || null)}
                    />
                  </L>
                  <L label={t("badgeAr")}>
                    <Input
                      dir="rtl"
                      value={editing.badgeAr ?? ""}
                      onChange={(e) => set("badgeAr", e.target.value || null)}
                    />
                  </L>
                  <L label={t("startsAt")}>
                    <Input
                      type="datetime-local"
                      dir="ltr"
                      value={toLocalInput(editing.startsAt)}
                      onChange={(e) =>
                        set("startsAt", fromLocalInput(e.target.value))
                      }
                    />
                  </L>
                  <L label={t("endsAt")}>
                    <Input
                      type="datetime-local"
                      dir="ltr"
                      className={err("endsAt")}
                      value={toLocalInput(editing.endsAt)}
                      onChange={(e) =>
                        set("endsAt", fromLocalInput(e.target.value))
                      }
                    />
                  </L>
                </div>
                <p className="text-xs text-muted-foreground">
                  {t("badgeHint")} {t("alwaysOn")}
                </p>
                <label className="flex items-center gap-2 text-sm font-medium">
                  <Checkbox
                    checked={editing.active}
                    onCheckedChange={(on) => set("active", on === true)}
                  />
                  {t("active")}
                </label>
                <div className="flex items-center justify-between gap-2 pt-2">
                  {editing.id ? (
                    <Button
                      type="button"
                      variant="ghost"
                      className="text-destructive"
                      disabled={pending}
                      onClick={() => remove(editing.id!)}
                    >
                      {tCommon("delete")}
                    </Button>
                  ) : (
                    <span />
                  )}
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => setEditing(null)}
                    >
                      {tCommon("cancel")}
                    </Button>
                    <Button type="submit" disabled={pending}>
                      {pending ? tCommon("saving") : tCommon("save")}
                    </Button>
                  </div>
                </div>
              </div>

              <aside className="flex flex-col gap-2 rounded-2xl bg-secondary/60 p-3">
                <h3 className="text-sm font-semibold">{t("preview")}</h3>
                <p className="text-xs text-muted-foreground">
                  {t("previewHint")}
                </p>
                {affected.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">
                    {t("previewNone")}
                  </p>
                ) : (
                  <>
                    <p className="price text-xs font-semibold text-magenta">
                      {t("previewMatches", { count: affected.length })}
                    </p>
                    <ul className="flex flex-col divide-y divide-border">
                      {affected.slice(0, 6).map(({ s, price }) => (
                        <li
                          key={s.id}
                          className="flex items-center justify-between gap-2 py-2 text-sm"
                        >
                          <span className="min-w-0 flex-1 truncate" dir="ltr">
                            {s.nameEn}
                          </span>
                          <span className="price text-xs text-muted-foreground line-through">
                            {formatPrice(price.compareAtEgp ?? s.priceEgp)}
                          </span>
                          <span className="price font-semibold">
                            {formatPrice(price.finalEgp)}
                          </span>
                          {price.discountPercent != null && (
                            <Badge className="bg-magenta text-white">
                              {t("offPercent", {
                                percent: price.discountPercent,
                              })}
                            </Badge>
                          )}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </aside>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function L({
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

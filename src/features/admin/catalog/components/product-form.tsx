"use client";

import { Plus, Trash } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { SKIN_CONCERNS } from "@/shared/lib/concerns";
import { saveProductAction } from "../actions";
import type { AdminProductInput } from "../api/catalog-admin";
import { ImageUploader, type SortableImage } from "./image-uploader";

export interface Option {
  id: string;
  label: string;
}

type Variant = AdminProductInput["variants"][number];

const emptyVariant = (sortOrder: number, isDefault: boolean): Variant => ({
  labelEn: isDefault ? "Standard" : "",
  labelAr: null,
  shadeHex: null,
  priceEgp: 0,
  compareAtPriceEgp: null,
  stockQty: 0,
  isDefault,
  active: true,
  sortOrder,
});

export const emptyProduct = (): AdminProductInput => ({
  slug: "",
  brandId: "",
  categoryId: "",
  nameEn: "",
  nameAr: null,
  shortDescEn: null,
  shortDescAr: null,
  longDescEn: null,
  longDescAr: null,
  howToUseEn: null,
  howToUseAr: null,
  ingredientsEn: null,
  ingredientsAr: null,
  skinConcerns: [],
  searchAliases: [],
  featured: false,
  bestSeller: false,
  active: false,
  variants: [emptyVariant(0, true)],
  images: [],
});

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/**
 * Product editor (BRIEF §11.2): EN/AR side by side per field group, variants inline,
 * images with drag order. Local state, server-validated; the failing field is
 * highlighted from the action's `field` path.
 */
export function ProductForm({
  initial,
  brands,
  categories,
}: {
  initial: AdminProductInput;
  brands: Option[];
  categories: Option[];
}) {
  const t = useTranslations("admin.products");
  const tCommon = useTranslations("admin.common");
  const tConcern = useTranslations("concerns");
  const router = useRouter();
  const [p, setP] = useState<AdminProductInput>(initial);
  const [slugTouched, setSlugTouched] = useState(!!initial.id);
  const [errorField, setErrorField] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const set = <K extends keyof AdminProductInput>(
    k: K,
    v: AdminProductInput[K],
  ) => setP((prev) => ({ ...prev, [k]: v }));
  const setVariant = (i: number, patch: Partial<Variant>) =>
    setP((prev) => ({
      ...prev,
      variants: prev.variants.map((v, idx) =>
        idx === i ? { ...v, ...patch } : v,
      ),
    }));
  const images: SortableImage[] = p.images.map((img) => ({
    key: img.id ?? img.path,
    path: img.path,
    altEn: img.altEn,
    altAr: img.altAr,
  }));

  function submit() {
    setErrorField(null);
    startTransition(async () => {
      const result = await saveProductAction({
        ...p,
        searchAliases: p.searchAliases.map((a) => a.trim()).filter(Boolean),
        variants: p.variants.map((v, i) => ({ ...v, sortOrder: i })),
        images: p.images.map((img, i) => ({ ...img, sortOrder: i })),
      });
      if (result.ok) {
        toast.success(t("saved"));
        if (!p.id) router.replace(`/admin/products/${result.id}`);
        else router.refresh();
      } else {
        setErrorField(result.field ?? null);
        if (result.error === "one_default_variant")
          toast.error(t("oneDefault"));
        else if (result.field === "slug" && result.error !== "invalid")
          toast.error(t("slugTaken"));
        else toast.error(t("saveFailed"));
      }
    });
  }

  const err = (name: string) =>
    errorField?.startsWith(name)
      ? "border-destructive ring-1 ring-destructive"
      : "";

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <Tabs defaultValue="details">
        <TabsList className="flex-wrap">
          <TabsTrigger value="details">{t("tabDetails")}</TabsTrigger>
          <TabsTrigger value="variants">{t("tabVariants")}</TabsTrigger>
          <TabsTrigger value="images">{t("tabImages")}</TabsTrigger>
        </TabsList>

        <TabsContent value="details" className="flex flex-col gap-5 pt-4">
          <section className="grid gap-4 rounded-2xl bg-card p-4 shadow-sm md:grid-cols-2">
            <Field label={t("name")} hint={t("nameHint")}>
              <Input
                value={p.nameEn}
                dir="ltr"
                className={err("nameEn")}
                onChange={(e) => {
                  set("nameEn", e.target.value);
                  if (!slugTouched) set("slug", slugify(e.target.value));
                }}
                required
              />
            </Field>
            <Field label={t("slug")} hint={t("slugHint")}>
              <Input
                value={p.slug}
                dir="ltr"
                className={`font-mono ${err("slug")}`}
                onChange={(e) => {
                  setSlugTouched(true);
                  set("slug", slugify(e.target.value));
                }}
                required
              />
            </Field>
            <Field label={t("brand")}>
              <Select
                value={p.brandId}
                onValueChange={(v) => set("brandId", v)}
              >
                <SelectTrigger className={err("brandId")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {brands.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label={t("category")}>
              <Select
                value={p.categoryId}
                onValueChange={(v) => set("categoryId", v)}
              >
                <SelectTrigger className={err("categoryId")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </section>

          <BilingualText
            label={t("shortDesc")}
            en={p.shortDescEn}
            ar={p.shortDescAr}
            rows={2}
            onEn={(v) => set("shortDescEn", v)}
            onAr={(v) => set("shortDescAr", v)}
            warn={!p.shortDescAr ? t("missingArabicHint") : undefined}
          />
          <BilingualText
            label={t("longDesc")}
            en={p.longDescEn}
            ar={p.longDescAr}
            rows={6}
            onEn={(v) => set("longDescEn", v)}
            onAr={(v) => set("longDescAr", v)}
          />
          <BilingualText
            label={t("howToUse")}
            en={p.howToUseEn}
            ar={p.howToUseAr}
            rows={4}
            onEn={(v) => set("howToUseEn", v)}
            onAr={(v) => set("howToUseAr", v)}
          />
          <BilingualText
            label={t("ingredients")}
            en={p.ingredientsEn}
            ar={p.ingredientsAr}
            rows={4}
            onEn={(v) => set("ingredientsEn", v)}
            onAr={(v) => set("ingredientsAr", v)}
          />

          <section className="grid gap-4 rounded-2xl bg-card p-4 shadow-sm md:grid-cols-2">
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-sm font-semibold">
                {t("concerns")}
              </legend>
              {SKIN_CONCERNS.map((c) => (
                <label key={c} className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={p.skinConcerns.includes(c)}
                    onCheckedChange={(on) =>
                      set(
                        "skinConcerns",
                        on
                          ? [...p.skinConcerns, c]
                          : p.skinConcerns.filter((x) => x !== c),
                      )
                    }
                  />
                  {tConcern(c)}
                </label>
              ))}
            </fieldset>
            <div className="flex flex-col gap-4">
              <Field label={t("aliases")} hint={t("aliasesHint")}>
                <Textarea
                  rows={3}
                  value={p.searchAliases.join(", ")}
                  onChange={(e) =>
                    set(
                      "searchAliases",
                      e.target.value.split(/[,،]/).map((s) => s.trimStart()),
                    )
                  }
                />
              </Field>
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-2 text-sm font-semibold">
                  {t("flags")}
                </legend>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={p.active}
                    onCheckedChange={(on) => set("active", on === true)}
                  />
                  {t("live")}
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={p.featured}
                    onCheckedChange={(on) => set("featured", on === true)}
                  />
                  {t("featured")}
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={p.bestSeller}
                    onCheckedChange={(on) => set("bestSeller", on === true)}
                  />
                  {t("bestSeller")}
                </label>
              </fieldset>
            </div>
          </section>
        </TabsContent>

        <TabsContent value="variants" className="flex flex-col gap-3 pt-4">
          <p className="text-sm text-muted-foreground">{t("variantHint")}</p>
          {errorField?.startsWith("variants") && (
            <p className="text-sm font-medium text-destructive">
              {t("oneDefault")}
            </p>
          )}
          <ul className="flex flex-col gap-3">
            {p.variants.map((v, i) => (
              <li
                key={v.id ?? `new-${i}`}
                className="grid gap-3 rounded-2xl bg-card p-4 shadow-sm md:grid-cols-6"
              >
                <Field label={t("variantLabel")}>
                  <Input
                    dir="ltr"
                    value={v.labelEn}
                    onChange={(e) => setVariant(i, { labelEn: e.target.value })}
                    required
                  />
                </Field>
                <Field label={t("variantLabelAr")}>
                  <Input
                    dir="rtl"
                    value={v.labelAr ?? ""}
                    onChange={(e) =>
                      setVariant(i, { labelAr: e.target.value || null })
                    }
                  />
                </Field>
                <Field label={t("price")}>
                  <Input
                    type="number"
                    min={0}
                    step={1}
                    inputMode="numeric"
                    value={v.priceEgp}
                    onChange={(e) =>
                      setVariant(i, { priceEgp: Number(e.target.value) })
                    }
                    required
                  />
                </Field>
                <Field label={t("compareAt")}>
                  <Input
                    type="number"
                    min={0}
                    step={1}
                    inputMode="numeric"
                    value={v.compareAtPriceEgp ?? ""}
                    onChange={(e) =>
                      setVariant(i, {
                        compareAtPriceEgp: e.target.value
                          ? Number(e.target.value)
                          : null,
                      })
                    }
                  />
                </Field>
                <Field label={t("stock")}>
                  <Input
                    type="number"
                    min={0}
                    step={1}
                    inputMode="numeric"
                    value={v.stockQty}
                    onChange={(e) =>
                      setVariant(i, { stockQty: Number(e.target.value) })
                    }
                    required
                  />
                </Field>
                <Field label={t("shade")}>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={v.shadeHex ?? "#f2abce"}
                      onChange={(e) =>
                        setVariant(i, { shadeHex: e.target.value })
                      }
                      className="size-9 rounded-md border border-input bg-transparent"
                      aria-label={t("shade")}
                    />
                    {v.shadeHex && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setVariant(i, { shadeHex: null })}
                      >
                        {tCommon("clear")}
                      </Button>
                    )}
                  </div>
                </Field>
                <div className="flex flex-wrap items-center gap-4 md:col-span-6">
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="radio"
                      name="default-variant"
                      checked={v.isDefault}
                      onChange={() =>
                        setP((prev) => ({
                          ...prev,
                          variants: prev.variants.map((x, idx) => ({
                            ...x,
                            isDefault: idx === i,
                          })),
                        }))
                      }
                      className="accent-magenta"
                    />
                    {t("default")}
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={v.active}
                      onCheckedChange={(on) =>
                        setVariant(i, { active: on === true })
                      }
                    />
                    {t("variantActive")}
                  </label>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="ms-auto text-destructive"
                    disabled={p.variants.length === 1}
                    onClick={() =>
                      setP((prev) => {
                        const rest = prev.variants.filter(
                          (_, idx) => idx !== i,
                        );
                        if (!rest.some((x) => x.isDefault) && rest[0])
                          rest[0] = { ...rest[0], isDefault: true };
                        return { ...prev, variants: rest };
                      })
                    }
                  >
                    <Trash size={14} aria-hidden="true" />
                    {t("removeVariant")}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          <Button
            type="button"
            variant="secondary"
            className="self-start gap-2"
            onClick={() =>
              set("variants", [
                ...p.variants,
                emptyVariant(p.variants.length, false),
              ])
            }
          >
            <Plus size={16} aria-hidden="true" />
            {t("addVariant")}
          </Button>
        </TabsContent>

        <TabsContent value="images" className="pt-4">
          <ImageUploader
            folder={p.slug || "unsorted"}
            images={images}
            onChange={(next) =>
              set(
                "images",
                next.map((img, i) => {
                  const prev = p.images.find(
                    (x) => (x.id ?? x.path) === img.key,
                  );
                  return {
                    id: prev?.id,
                    path: img.path,
                    variantId: prev?.variantId ?? null,
                    altEn: img.altEn,
                    altAr: img.altAr,
                    sortOrder: i,
                  };
                }),
              )
            }
          />
        </TabsContent>
      </Tabs>

      <div className="sticky bottom-0 -mx-4 flex items-center justify-end gap-2 border-t border-border bg-background/95 px-4 py-3 backdrop-blur md:static md:mx-0 md:border-0 md:bg-transparent md:p-0">
        <Button
          type="button"
          variant="ghost"
          onClick={() => router.push("/admin/products")}
        >
          {tCommon("cancel")}
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? tCommon("saving") : tCommon("save")}
        </Button>
      </div>
    </form>
  );
}

function Field({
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

function BilingualText({
  label,
  en,
  ar,
  rows,
  onEn,
  onAr,
  warn,
}: {
  label: string;
  en: string | null;
  ar: string | null;
  rows: number;
  onEn: (v: string | null) => void;
  onAr: (v: string | null) => void;
  warn?: string;
}) {
  const t = useTranslations("admin.products");
  return (
    <section className="grid gap-4 rounded-2xl bg-card p-4 shadow-sm md:grid-cols-2">
      <div className="md:col-span-2">
        <h3 className="text-sm font-semibold">{label}</h3>
        {warn && (
          <p className="mt-0.5 text-xs font-medium text-amber-700">{warn}</p>
        )}
      </div>
      <Field label={t("tabEnglish")}>
        <Textarea
          dir="ltr"
          rows={rows}
          value={en ?? ""}
          onChange={(e) => onEn(e.target.value || null)}
        />
      </Field>
      <Field label={t("tabArabic")}>
        <Textarea
          dir="rtl"
          rows={rows}
          value={ar ?? ""}
          onChange={(e) => onAr(e.target.value || null)}
        />
      </Field>
    </section>
  );
}

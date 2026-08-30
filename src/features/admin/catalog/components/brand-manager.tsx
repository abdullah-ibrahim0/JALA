"use client";

import { Plus } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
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
import { publicImageUrlClient } from "@/features/catalog/api/images";
import { deleteBrandAction, saveBrandAction } from "../actions";
import type { AdminBrandInput, AdminBrandRow } from "../api/catalog-admin";
import { uploadPublicImage } from "../api/upload";

const emptyBrand = (sortOrder: number): AdminBrandInput => ({
  slug: "",
  nameEn: "",
  nameAr: null,
  logoPath: null,
  logoSourceUrl: null,
  country: null,
  featured: false,
  verified: false,
  active: true,
  sortOrder,
  searchAliases: [],
});

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** Brands CRUD with logo upload (owner: "make the brands controllable in the admin like the products"). */
export function BrandManager({ brands }: { brands: AdminBrandRow[] }) {
  const t = useTranslations("admin.brands");
  const tCommon = useTranslations("admin.common");
  const router = useRouter();
  const [editing, setEditing] = useState<AdminBrandInput | null>(null);
  const [pending, startTransition] = useTransition();
  const [uploading, setUploading] = useState(false);

  function save() {
    if (!editing) return;
    startTransition(async () => {
      const r = await saveBrandAction({
        ...editing,
        slug: editing.slug || slugify(editing.nameEn),
      });
      if (r.ok) {
        toast.success(t("saved"));
        setEditing(null);
        router.refresh();
      } else toast.error(tCommon("error"));
    });
  }

  function remove(id: string) {
    if (!window.confirm(t("confirmDelete"))) return;
    startTransition(async () => {
      const r = await deleteBrandAction(id);
      if (r.ok) {
        toast.success(t("deleted"));
        setEditing(null);
        router.refresh();
      } else
        toast.error(
          r.error === "has_products" ? t("hasProducts") : tCommon("error"),
        );
    });
  }

  async function onLogo(file: File | undefined) {
    if (!file || !editing) return;
    setUploading(true);
    try {
      const path = await uploadPublicImage(
        "brand-logos",
        editing.slug || slugify(editing.nameEn) || "brand",
        file,
      );
      setEditing((b) => (b ? { ...b, logoPath: path } : b));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : tCommon("error"));
    } finally {
      setUploading(false);
    }
  }

  const set = <K extends keyof AdminBrandInput>(k: K, v: AdminBrandInput[K]) =>
    setEditing((b) => (b ? { ...b, [k]: v } : b));

  return (
    <div className="flex flex-col gap-3">
      <div className="flex justify-end">
        <Button
          type="button"
          className="gap-2"
          onClick={() => setEditing(emptyBrand(brands.length))}
        >
          <Plus size={16} aria-hidden="true" />
          {t("new")}
        </Button>
      </div>
      {brands.length === 0 ? (
        <p className="rounded-2xl bg-card p-10 text-center text-sm text-muted-foreground shadow-sm">
          {t("empty")}
        </p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {brands.map((b) => (
            <li key={b.id}>
              <button
                type="button"
                onClick={() => setEditing(b)}
                className="flex w-full items-center gap-3 rounded-2xl bg-card p-3 text-start shadow-sm transition hover:shadow-md"
              >
                <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1">
                  {b.logoPath ? (
                    // eslint-disable-next-line @next/next/no-img-element -- bucket preview
                    <img
                      src={publicImageUrlClient("brand-logos", b.logoPath)}
                      alt=""
                      className="max-h-full max-w-full object-contain"
                      loading="lazy"
                    />
                  ) : (
                    <span className="text-lg font-bold text-magenta">
                      {b.nameEn.slice(0, 1)}
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold" dir="ltr">
                    {b.nameEn}
                  </p>
                  <p className="price text-xs text-muted-foreground">
                    {t("productCount", { count: b.productCount })}
                  </p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {!b.active && (
                      <Badge variant="outline">{tCommon("no")}</Badge>
                    )}
                    {b.featured && <Badge>{t("featured")}</Badge>}
                    {!b.nameAr && (
                      <Badge
                        className="border-amber-300 bg-amber-100 text-amber-900"
                        variant="outline"
                      >
                        {tCommon("missingArabic")}
                      </Badge>
                    )}
                  </div>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}

      <Dialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing?.id ? t("edit") : t("new")}</DialogTitle>
          </DialogHeader>
          {editing && (
            <form
              className="flex flex-col gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                save();
              }}
            >
              <div className="flex items-center gap-4">
                <div className="flex size-20 items-center justify-center overflow-hidden rounded-xl bg-white p-1 shadow-inner">
                  {editing.logoPath && (
                    // eslint-disable-next-line @next/next/no-img-element -- bucket preview
                    <img
                      src={publicImageUrlClient(
                        "brand-logos",
                        editing.logoPath,
                      )}
                      alt=""
                      className="max-h-full max-w-full object-contain"
                    />
                  )}
                </div>
                <div className="flex flex-col gap-2">
                  <Label
                    htmlFor="brand-logo"
                    className="cursor-pointer rounded-full bg-secondary px-3 py-2 text-sm font-semibold"
                  >
                    {uploading ? tCommon("saving") : t("uploadLogo")}
                  </Label>
                  <input
                    id="brand-logo"
                    type="file"
                    accept="image/*,.svg"
                    className="sr-only"
                    onChange={(e) => void onLogo(e.target.files?.[0])}
                  />
                  {editing.logoPath && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => set("logoPath", null)}
                    >
                      {t("removeLogo")}
                    </Button>
                  )}
                  <p className="text-xs text-muted-foreground">
                    {t("logoHint")}
                  </p>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <L label={t("name")}>
                  <Input
                    dir="ltr"
                    value={editing.nameEn}
                    required
                    onChange={(e) => {
                      set("nameEn", e.target.value);
                      if (!editing.id) set("slug", slugify(e.target.value));
                    }}
                  />
                </L>
                <L label={t("nameAr")}>
                  <Input
                    dir="rtl"
                    value={editing.nameAr ?? ""}
                    onChange={(e) => set("nameAr", e.target.value || null)}
                  />
                </L>
                <L label={t("slug")}>
                  <Input
                    dir="ltr"
                    className="font-mono"
                    value={editing.slug}
                    required
                    onChange={(e) => set("slug", slugify(e.target.value))}
                  />
                </L>
                <L label={t("country")}>
                  <Input
                    dir="ltr"
                    value={editing.country ?? ""}
                    onChange={(e) => set("country", e.target.value || null)}
                  />
                </L>
                <L label={t("sourceUrl")}>
                  <Input
                    dir="ltr"
                    type="url"
                    value={editing.logoSourceUrl ?? ""}
                    onChange={(e) =>
                      set("logoSourceUrl", e.target.value || null)
                    }
                  />
                </L>
                <L label={t("sortOrder")}>
                  <Input
                    dir="ltr"
                    type="number"
                    step={1}
                    value={editing.sortOrder}
                    onChange={(e) => set("sortOrder", Number(e.target.value))}
                  />
                </L>
                <L label={t("aliases")}>
                  <Input
                    value={editing.searchAliases.join(", ")}
                    onChange={(e) =>
                      set(
                        "searchAliases",
                        e.target.value.split(/[,،]/).map((s) => s.trimStart()),
                      )
                    }
                  />
                </L>
              </div>
              <div className="flex flex-wrap gap-4 text-sm">
                <label className="flex items-center gap-2">
                  <Checkbox
                    checked={editing.active}
                    onCheckedChange={(on) => set("active", on === true)}
                  />
                  {t("active")}
                </label>
                <label className="flex items-center gap-2">
                  <Checkbox
                    checked={editing.featured}
                    onCheckedChange={(on) => set("featured", on === true)}
                  />
                  {t("featured")}
                </label>
                <label className="flex items-center gap-2">
                  <Checkbox
                    checked={editing.verified}
                    onCheckedChange={(on) => set("verified", on === true)}
                  />
                  {t("verified")}
                </label>
              </div>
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
                  <Button type="submit" disabled={pending || uploading}>
                    {pending ? tCommon("saving") : tCommon("save")}
                  </Button>
                </div>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function L({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label className="text-sm font-semibold">{label}</Label>
      {children}
    </div>
  );
}

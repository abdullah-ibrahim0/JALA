"use client";

import { DotsSixVertical, Plus } from "@phosphor-icons/react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { publicImageUrlClient } from "@/features/catalog/api/images";
import {
  deleteCategoryAction,
  reorderCategoriesAction,
  saveCategoryAction,
} from "../actions";
import type {
  AdminCategoryInput,
  AdminCategoryRow,
} from "../api/catalog-admin";
import { uploadPublicImage } from "../api/upload";

const NONE = "__none__";
const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** Categories CRUD: parent nesting, drag order for top level, tile photo upload. */
export function CategoryManager({
  categories,
}: {
  categories: AdminCategoryRow[];
}) {
  const t = useTranslations("admin.categories");
  const tCommon = useTranslations("admin.common");
  const router = useRouter();
  const [editing, setEditing] = useState<AdminCategoryInput | null>(null);
  const [pending, startTransition] = useTransition();
  const [uploading, setUploading] = useState(false);
  const topLevel = categories.filter((c) => !c.parentId);
  const [order, setOrder] = useState(topLevel.map((c) => c.id));
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  // Keep local order in sync when the server list changes (new/deleted rows).
  const ids = topLevel.map((c) => c.id);
  const ordered = [
    ...order.filter((id) => ids.includes(id)),
    ...ids.filter((id) => !order.includes(id)),
  ];
  const byId = new Map(categories.map((c) => [c.id, c]));

  function onDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const next = arrayMove(
      ordered,
      ordered.indexOf(String(active.id)),
      ordered.indexOf(String(over.id)),
    );
    setOrder(next);
    startTransition(async () => {
      const r = await reorderCategoriesAction(next);
      if (r.ok) toast.success(t("reordered"));
      else toast.error(tCommon("error"));
      router.refresh();
    });
  }

  function save() {
    if (!editing) return;
    startTransition(async () => {
      const r = await saveCategoryAction({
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
      const r = await deleteCategoryAction(id);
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

  async function onImage(file: File | undefined) {
    if (!file || !editing) return;
    setUploading(true);
    try {
      const path = await uploadPublicImage(
        "site-media",
        `categories/${editing.slug || "category"}`,
        file,
      );
      setEditing((c) => (c ? { ...c, imagePath: path } : c));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : tCommon("error"));
    } finally {
      setUploading(false);
    }
  }

  const set = <K extends keyof AdminCategoryInput>(
    k: K,
    v: AdminCategoryInput[K],
  ) => setEditing((c) => (c ? { ...c, [k]: v } : c));

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{t("dragHint")}</p>
        <Button
          type="button"
          className="gap-2"
          onClick={() =>
            setEditing({
              slug: "",
              parentId: null,
              nameEn: "",
              nameAr: null,
              imagePath: null,
              active: true,
              showOnHomepage: false,
              sortOrder: categories.length,
            })
          }
        >
          <Plus size={16} aria-hidden="true" />
          {t("new")}
        </Button>
      </div>

      {categories.length === 0 ? (
        <p className="rounded-2xl bg-card p-10 text-center text-sm text-muted-foreground shadow-sm">
          {t("empty")}
        </p>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={onDragEnd}
        >
          <SortableContext
            items={ordered}
            strategy={verticalListSortingStrategy}
          >
            <ul className="flex flex-col gap-2">
              {ordered.map((id) => {
                const c = byId.get(id);
                if (!c) return null;
                const children = categories.filter((x) => x.parentId === c.id);
                return (
                  <SortableRow
                    key={c.id}
                    category={c}
                    onEdit={() => setEditing(c)}
                  >
                    {children.length > 0 && (
                      <ul className="mt-2 flex flex-wrap gap-1.5">
                        {children.map((ch) => (
                          <li key={ch.id}>
                            <button
                              type="button"
                              onClick={() => setEditing(ch)}
                              className="rounded-full bg-secondary px-3 py-1 text-xs font-medium hover:bg-accent"
                            >
                              {ch.nameEn}
                              {!ch.active && (
                                <span className="ms-1 opacity-60">{"·"}</span>
                              )}
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </SortableRow>
                );
              })}
            </ul>
          </SortableContext>
        </DndContext>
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
                <div className="aspect-[4/5] w-20 overflow-hidden rounded-xl bg-secondary">
                  {editing.imagePath && (
                    // eslint-disable-next-line @next/next/no-img-element -- bucket preview
                    <img
                      src={publicImageUrlClient(
                        "site-media",
                        editing.imagePath,
                      )}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  )}
                </div>
                <div className="flex flex-col gap-2">
                  <Label
                    htmlFor="cat-image"
                    className="cursor-pointer rounded-full bg-secondary px-3 py-2 text-sm font-semibold"
                  >
                    {uploading ? tCommon("saving") : t("uploadImage")}
                  </Label>
                  <input
                    id="cat-image"
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => void onImage(e.target.files?.[0])}
                  />
                  {editing.imagePath && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => set("imagePath", null)}
                    >
                      {t("removeImage")}
                    </Button>
                  )}
                  <p className="text-xs text-muted-foreground">
                    {t("imageHint")}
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
                <L label={t("parent")}>
                  <Select
                    value={editing.parentId ?? NONE}
                    onValueChange={(v) =>
                      set("parentId", v === NONE ? null : v)
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE}>{t("noParent")}</SelectItem>
                      {topLevel
                        .filter((c) => c.id !== editing.id)
                        .map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.nameEn}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </L>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={editing.active}
                  onCheckedChange={(on) => set("active", on === true)}
                />
                {t("active")}
              </label>
              {/* Only departments get a homepage tile — children live in the menu. */}
              {editing.parentId === null && (
                <label className="flex items-start gap-2 text-sm">
                  <Checkbox
                    className="mt-0.5"
                    checked={editing.showOnHomepage}
                    onCheckedChange={(on) =>
                      set("showOnHomepage", on === true)
                    }
                  />
                  <span>
                    {t("showOnHomepage")}
                    <span className="block text-xs text-muted-foreground">
                      {t("showOnHomepageHint")}
                    </span>
                  </span>
                </label>
              )}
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

function SortableRow({
  category: c,
  onEdit,
  children,
}: {
  category: AdminCategoryRow;
  onEdit: () => void;
  children?: React.ReactNode;
}) {
  const t = useTranslations("admin.categories");
  const tCommon = useTranslations("admin.common");
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: c.id });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`flex items-start gap-3 rounded-2xl bg-card p-3 shadow-sm ${isDragging ? "z-10 ring-2 ring-magenta" : ""}`}
    >
      <button
        type="button"
        className="mt-1 flex size-9 shrink-0 cursor-grab touch-none items-center justify-center rounded-full hover:bg-accent"
        aria-label={t("dragHandle", { name: c.nameEn })}
        {...attributes}
        {...listeners}
      >
        <DotsSixVertical size={18} aria-hidden="true" />
      </button>
      <div className="size-12 shrink-0 overflow-hidden rounded-xl bg-secondary">
        {c.imagePath && (
          // eslint-disable-next-line @next/next/no-img-element -- bucket preview
          <img
            src={publicImageUrlClient("site-media", c.imagePath)}
            alt=""
            className="h-full w-full object-cover"
            loading="lazy"
          />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <button type="button" onClick={onEdit} className="text-start">
          <p className="font-semibold" dir="ltr">
            {c.nameEn}
          </p>
          <p className="text-xs text-muted-foreground">
            {c.nameAr ?? tCommon("missingArabic")}
            {" · "}
            <span className="price">
              {t("products", { count: c.productCount })}
            </span>
          </p>
        </button>
        <div className="mt-1 flex flex-wrap gap-1">
          {!c.active && <Badge variant="outline">{tCommon("no")}</Badge>}
          {c.showOnHomepage && <Badge>{t("onHomepage")}</Badge>}
        </div>
        {children}
      </div>
      <Button type="button" size="sm" variant="ghost" onClick={onEdit}>
        {tCommon("edit")}
      </Button>
    </li>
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

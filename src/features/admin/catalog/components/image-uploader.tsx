"use client";

import { DotsSixVertical, Trash, UploadSimple } from "@phosphor-icons/react";
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { publicImageUrlClient } from "@/features/catalog/api/images";
import { uploadPublicImage } from "../api/upload";

export interface SortableImage {
  key: string;
  path: string;
  altEn: string | null;
  altAr: string | null;
}

/**
 * Multi-image uploader with drag reorder (BRIEF §11.2). Uploads go straight to the
 * public bucket from the browser (staff session, compressed to WebP); the parent saves
 * paths with the product. Keyboard reorder via dnd-kit's sortable keyboard coordinates.
 */
export function ImageUploader({
  images,
  onChange,
  folder,
}: {
  images: SortableImage[];
  onChange: (next: SortableImage[]) => void;
  folder: string;
}) {
  const t = useTranslations("admin.products");
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    const list = Array.from(files);
    const added: SortableImage[] = [];
    try {
      for (const [i, file] of list.entries()) {
        const path = await uploadPublicImage(
          "product-images",
          folder,
          file,
          (p) => setProgress(Math.round(((i + p / 100) / list.length) * 100)),
        );
        added.push({ key: path, path, altEn: null, altAr: null });
      }
      onChange([...images, ...added]);
    } catch (e) {
      toast.error(
        t("uploadFailed", { message: e instanceof Error ? e.message : "" }),
      );
      if (added.length) onChange([...images, ...added]);
    } finally {
      setProgress(null);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function onDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const from = images.findIndex((i) => i.key === active.id);
    const to = images.findIndex((i) => i.key === over.id);
    onChange(arrayMove(images, from, to));
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          onChange={(e) => void handleFiles(e.target.files)}
        />
        <Button
          asChild
          type="button"
          variant="secondary"
          disabled={progress !== null}
        >
          <label htmlFor={inputId} className="cursor-pointer gap-2">
            <UploadSimple size={16} aria-hidden="true" />
            {progress === null
              ? t("upload")
              : t("uploading", { percent: progress })}
          </label>
        </Button>
        <p className="text-xs text-muted-foreground">{t("dragToReorder")}</p>
      </div>

      {images.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          {t("noImages")}
        </p>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={onDragEnd}
        >
          <SortableContext
            items={images.map((i) => i.key)}
            strategy={rectSortingStrategy}
          >
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {images.map((img, index) => (
                <SortableTile
                  key={img.key}
                  image={img}
                  index={index}
                  total={images.length}
                  onRemove={() =>
                    onChange(images.filter((i) => i.key !== img.key))
                  }
                  onMove={(dir) =>
                    onChange(arrayMove(images, index, index + dir))
                  }
                  onAlt={(patch) =>
                    onChange(
                      images.map((i) =>
                        i.key === img.key ? { ...i, ...patch } : i,
                      ),
                    )
                  }
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}
    </div>
  );
}

function SortableTile({
  image,
  index,
  total,
  onRemove,
  onMove,
  onAlt,
}: {
  image: SortableImage;
  index: number;
  total: number;
  onRemove: () => void;
  onMove: (dir: -1 | 1) => void;
  onAlt: (patch: Partial<Pick<SortableImage, "altEn" | "altAr">>) => void;
}) {
  const t = useTranslations("admin.products");
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: image.key,
  });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`flex flex-col gap-2 rounded-xl bg-card p-2 shadow-sm ${isDragging ? "z-10 ring-2 ring-magenta" : ""}`}
    >
      <div className="relative aspect-square overflow-hidden rounded-lg bg-white">
        {/* eslint-disable-next-line @next/next/no-img-element -- admin preview of arbitrary bucket paths */}
        <img
          src={publicImageUrlClient("product-images", image.path)}
          alt={image.altEn ?? ""}
          className="h-full w-full object-contain"
        />
        {index === 0 && (
          <span className="absolute start-2 top-2 rounded-full bg-magenta px-2 py-0.5 text-[10px] font-bold text-white uppercase">
            {t("cover")}
          </span>
        )}
        <button
          type="button"
          className="absolute end-2 top-2 flex size-8 cursor-grab touch-none items-center justify-center rounded-full bg-card/90 shadow"
          aria-label={t("dragToReorder")}
          {...attributes}
          {...listeners}
        >
          <DotsSixVertical size={16} aria-hidden="true" />
        </button>
      </div>
      <Input
        value={image.altEn ?? ""}
        onChange={(e) => onAlt({ altEn: e.target.value || null })}
        placeholder={t("altEn")}
        aria-label={t("altEn")}
        className="h-8 text-xs"
      />
      <Input
        value={image.altAr ?? ""}
        onChange={(e) => onAlt({ altAr: e.target.value || null })}
        placeholder={t("altAr")}
        aria-label={t("altAr")}
        dir="rtl"
        className="h-8 text-xs"
      />
      <div className="flex items-center justify-between gap-1">
        <div className="flex gap-1">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={index === 0}
            onClick={() => onMove(-1)}
          >
            {t("moveUp")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={index === total - 1}
            onClick={() => onMove(1)}
          >
            {t("moveDown")}
          </Button>
        </div>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label={t("removeImage")}
          onClick={onRemove}
        >
          <Trash size={16} aria-hidden="true" />
        </Button>
      </div>
    </li>
  );
}

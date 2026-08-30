"use client";

import { DotsSixVertical } from "@phosphor-icons/react";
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
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { publicImageUrlClient } from "@/features/catalog/api/images";
import {
  uploadPublicFile,
  uploadPublicImage,
} from "@/features/admin/catalog/api/upload";
import { saveHomepageAction } from "../actions";
import type {
  AdminSettings,
  HeroMedia,
  HomepageSectionKey,
} from "../api/site-admin";

type Section = AdminSettings["homepageSections"][number];

/** Homepage control (BRIEF §8.2, §11.2): section order/visibility + hero video. */
export function HomepageEditor({ settings }: { settings: AdminSettings }) {
  const t = useTranslations("admin.homepage");
  const tCommon = useTranslations("admin.common");
  const router = useRouter();
  const [sections, setSections] = useState<Section[]>(
    settings.homepageSections,
  );
  const [hero, setHero] = useState<HeroMedia>(settings.heroMedia);
  const [uploading, setUploading] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  function onDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    setSections((s) =>
      arrayMove(
        s,
        s.findIndex((x) => x.key === active.id),
        s.findIndex((x) => x.key === over.id),
      ),
    );
  }

  async function onVideo(file: File | undefined) {
    if (!file) return;
    setUploading("video");
    try {
      const path = await uploadPublicFile("site-media", "hero", file);
      setHero((h) => ({ ...h, mode: "custom", videoPath: path }));
      toast.success(t("videoReady"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tCommon("error"));
    } finally {
      setUploading(null);
    }
  }

  async function onPoster(file: File | undefined) {
    if (!file) return;
    setUploading("poster");
    try {
      const path = await uploadPublicImage("site-media", "hero", file);
      setHero((h) => ({ ...h, posterPath: path }));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tCommon("error"));
    } finally {
      setUploading(null);
    }
  }

  function save() {
    if (hero.mode === "custom" && !hero.videoPath) {
      toast.error(t("videoRequired"));
      return;
    }
    startTransition(async () => {
      const r = await saveHomepageAction({ sections, heroMedia: hero });
      if (r.ok) {
        toast.success(t("saved"));
        router.refresh();
      } else toast.error(tCommon("error"));
    });
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <section className="flex flex-col gap-3 rounded-2xl bg-card p-4 shadow-sm">
        <div>
          <h2 className="font-semibold">{t("sectionsTitle")}</h2>
          <p className="text-xs text-muted-foreground">{t("sectionsHint")}</p>
        </div>
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={onDragEnd}
        >
          <SortableContext
            items={sections.map((s) => s.key)}
            strategy={verticalListSortingStrategy}
          >
            <ul className="flex flex-col gap-2">
              {sections.map((s) => (
                <SortableSection
                  key={s.key}
                  section={s}
                  label={t(
                    `section_${s.key}` as `section_${HomepageSectionKey}`,
                  )}
                  onToggle={(on) =>
                    setSections((all) =>
                      all.map((x) =>
                        x.key === s.key ? { ...x, enabled: on } : x,
                      ),
                    )
                  }
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      </section>

      <section className="flex flex-col gap-4 rounded-2xl bg-card p-4 shadow-sm">
        <div>
          <h2 className="font-semibold">{t("heroTitle")}</h2>
          <p className="text-xs text-muted-foreground">{t("heroHint")}</p>
        </div>
        <fieldset className="flex flex-col gap-2 text-sm">
          {(["default", "custom", "none"] as const).map((mode) => (
            <label key={mode} className="flex items-center gap-2">
              <input
                type="radio"
                name="hero-mode"
                className="accent-magenta"
                checked={hero.mode === mode}
                onChange={() => setHero((h) => ({ ...h, mode }))}
              />
              {t(
                `hero${mode[0].toUpperCase()}${mode.slice(1)}` as "heroDefault",
              )}
            </label>
          ))}
        </fieldset>

        {hero.mode === "custom" && (
          <div className="flex flex-col gap-3 rounded-xl bg-secondary/60 p-3">
            {hero.videoPath && (
              <video
                src={publicImageUrlClient("site-media", hero.videoPath)}
                poster={
                  hero.posterPath
                    ? publicImageUrlClient("site-media", hero.posterPath)
                    : undefined
                }
                controls
                muted
                playsInline
                className="max-h-64 w-full rounded-lg bg-black object-contain"
              />
            )}
            <div className="flex flex-wrap items-center gap-2">
              <Label
                htmlFor="hero-video"
                className="cursor-pointer rounded-full bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground"
              >
                {uploading === "video" ? tCommon("saving") : t("uploadVideo")}
              </Label>
              <input
                id="hero-video"
                type="file"
                accept="video/mp4,video/webm"
                className="sr-only"
                onChange={(e) => void onVideo(e.target.files?.[0])}
              />
              <Label
                htmlFor="hero-poster"
                className="cursor-pointer rounded-full bg-secondary px-3 py-2 text-sm font-semibold"
              >
                {uploading === "poster" ? tCommon("saving") : t("uploadPoster")}
              </Label>
              <input
                id="hero-poster"
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => void onPoster(e.target.files?.[0])}
              />
              {hero.videoPath && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    setHero((h) => ({
                      ...h,
                      videoPath: null,
                      posterPath: null,
                    }))
                  }
                >
                  {t("removeVideo")}
                </Button>
              )}
            </div>
            <p className="text-xs text-muted-foreground">{t("posterHint")}</p>
          </div>
        )}
      </section>

      <div className="flex justify-end lg:col-span-2">
        <Button
          type="button"
          disabled={pending || uploading !== null}
          onClick={save}
        >
          {pending ? tCommon("saving") : tCommon("save")}
        </Button>
      </div>
    </div>
  );
}

function SortableSection({
  section,
  label,
  onToggle,
}: {
  section: Section;
  label: string;
  onToggle: (on: boolean) => void;
}) {
  const t = useTranslations("admin.homepage");
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: section.key });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`flex items-center gap-3 rounded-xl border border-border bg-background px-3 py-2 ${isDragging ? "z-10 ring-2 ring-magenta" : ""} ${section.enabled ? "" : "opacity-60"}`}
    >
      <button
        type="button"
        className="flex size-8 cursor-grab touch-none items-center justify-center rounded-full hover:bg-accent"
        aria-label={t("dragHandle", { name: label })}
        {...attributes}
        {...listeners}
      >
        <DotsSixVertical size={18} aria-hidden="true" />
      </button>
      <span className="flex-1 text-sm font-medium">{label}</span>
      <Checkbox
        checked={section.enabled}
        onCheckedChange={(on) => onToggle(on === true)}
        aria-label={label}
      />
    </li>
  );
}

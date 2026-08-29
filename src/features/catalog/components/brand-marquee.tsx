"use client";

import { Pause, Play } from "@phosphor-icons/react";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { useDirection } from "@/components/ui/direction";
import { Marquee } from "@/components/ui/marquee";
import { Link } from "@/i18n/navigation";
import { BrandLogo } from "./brand-logo";

interface MarqueeBrand {
  id: string;
  slug: string;
  nameEn: string;
  nameLocalized: string;
  logoPath: string | null;
}

/**
 * Home brand strip (BRIEF §8.2 #5) as a slow logo marquee: pauses on hover, has an
 * explicit pause/play control (WCAG 2.2.2), runs reversed in RTL so it flows with the
 * reading direction, and freezes under prefers-reduced-motion. The full searchable
 * grid lives at /brands.
 */
export function BrandMarquee({ brands }: { brands: MarqueeBrand[] }) {
  const t = useTranslations("home");
  const direction = useDirection();
  const [paused, setPaused] = useState(false);

  return (
    <div className="relative">
      <Marquee
        pauseOnHover
        paused={paused}
        reverse={direction === "rtl"}
        repeat={3}
        className="[--duration:55s] [--gap:0.75rem] p-0"
      >
        {brands.map((brand) => (
          <Link
            key={brand.id}
            href={`/b/${brand.slug}`}
            className="flex h-20 w-36 shrink-0 items-center justify-center rounded-xl border border-border bg-card p-4 transition-all hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-2 focus-visible:outline-ring"
          >
            <BrandLogo
              slug={brand.slug}
              nameEn={brand.nameEn}
              nameAr={brand.nameLocalized}
              logoPath={brand.logoPath}
            />
          </Link>
        ))}
      </Marquee>
      <button
        type="button"
        onClick={() => setPaused((p) => !p)}
        aria-pressed={paused}
        aria-label={paused ? t("marqueePlay") : t("marqueePause")}
        className="absolute -top-12 end-0 flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
      >
        {paused ? (
          <Play size={14} weight="fill" aria-hidden="true" />
        ) : (
          <Pause size={14} weight="fill" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}

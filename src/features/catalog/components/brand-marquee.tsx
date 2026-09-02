"use client";

import { Pause, Play } from "@phosphor-icons/react";
import AutoScroll from "embla-carousel-auto-scroll";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  type CarouselApi,
} from "@/components/ui/carousel";
import { useDirection } from "@/components/ui/direction";
import { Link } from "@/i18n/navigation";
import { BrandLogo } from "./brand-logo";

interface MarqueeBrand {
  id: string;
  slug: string;
  nameEn: string;
  nameLocalized: string;
  logoPath: string | null;
}

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
function subscribeReducedMotion(onChange: () => void) {
  const mq = window.matchMedia(REDUCED_MOTION_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}
function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION_QUERY).matches,
    () => false,
  );
}

/**
 * Home brand strip (BRIEF §8.2 #5): a continuously scrolling, draggable logo strip on
 * Embla auto-scroll — direction-aware (the CSS marquee broke in RTL), pauses on hover
 * and via an explicit control (WCAG 2.2.2), frozen under prefers-reduced-motion.
 * The full grid lives at /brands.
 */
export function BrandMarquee({ brands }: { brands: MarqueeBrand[] }) {
  const t = useTranslations("home");
  const direction = useDirection();
  const [api, setApi] = useState<CarouselApi>();
  const [userPaused, setUserPaused] = useState(false);
  const reducedMotion = useReducedMotion();
  const paused = userPaused || reducedMotion;
  const [autoScroll] = useState(() =>
    AutoScroll({
      speed: 0.8,
      stopOnInteraction: false,
      stopOnMouseEnter: true,
      stopOnFocusIn: true,
    }),
  );

  useEffect(() => {
    if (!api) return;
    if (paused) autoScroll.stop();
    else autoScroll.play();
  }, [api, paused, autoScroll]);

  // Enough copies to loop seamlessly even on wide screens.
  const items = brands.length < 12 ? [...brands, ...brands] : brands;

  return (
    <div className="relative">
      <Carousel
        setApi={setApi}
        opts={{ loop: true, direction, dragFree: true, align: "start" }}
        plugins={[autoScroll]}
      >
        <CarouselContent className="-ms-3">
          {items.map((brand, i) => (
            <CarouselItem
              key={`${brand.id}-${i}`}
              className="basis-auto ps-3"
              aria-hidden={i >= brands.length ? true : undefined}
            >
              <Link
                href={`/b/${brand.slug}`}
                tabIndex={i >= brands.length ? -1 : undefined}
                className="flex h-24 w-40 items-center justify-center rounded-2xl border border-border bg-card p-3 shadow-sm transition-all hover:-translate-y-0.5 hover:border-magenta hover:shadow-md focus-visible:outline-2 focus-visible:outline-ring"
              >
                {/* Many marks are round emblems, so object-contain caps them at the
                    box height — the tile has to be tall for the logo to read. */}
                <BrandLogo
                  slug={brand.slug}
                  nameEn={brand.nameEn}
                  nameAr={brand.nameLocalized}
                  logoPath={brand.logoPath}
                  className="relative block h-14 w-full"
                />
              </Link>
            </CarouselItem>
          ))}
        </CarouselContent>
      </Carousel>
      <button
        type="button"
        onClick={() => !reducedMotion && setUserPaused((p) => !p)}
        aria-pressed={paused}
        aria-label={paused ? t("marqueePlay") : t("marqueePause")}
        className="absolute -top-12 end-0 flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:text-magenta focus-visible:outline-2 focus-visible:outline-ring"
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

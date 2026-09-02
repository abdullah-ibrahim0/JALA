"use client";

import { CaretLeft, CaretRight, Pause, Play } from "@phosphor-icons/react";
import Autoplay from "embla-carousel-autoplay";
import Fade from "embla-carousel-fade";
import Image from "next/image";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  type CarouselApi,
} from "@/components/ui/carousel";
import { useDirection } from "@/components/ui/direction";
import { ShimmerButton } from "@/components/ui/shimmer-button";
import { useRouter } from "@/i18n/navigation";
import { WordReveal } from "@/shared/ui/motion/word-reveal";
import { cn } from "@/lib/utils";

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

export type HeroTone = "magenta" | "plum" | "blush";

export interface HeroSlide {
  key: string;
  eyebrow: string;
  title: string;
  body: string;
  cta: string;
  href: string;
  tone: HeroTone;
  /** Packshot (white canvas) shown in the product frame. */
  productImage: string | null;
  productAlt: string;
  /** Owner-supplied brand video shown instead of the product frame. */
  video?: { sources: { src: string; type: string }[]; poster: string };
}

const TONE: Record<
  HeroTone,
  { block: string; eyebrow: string; frame: string }
> = {
  // Dress pink is the lead block; plum and magenta give the carousel contrast.
  blush: {
    block: "bg-pink text-pink-foreground",
    eyebrow: "text-magenta",
    frame: "bg-card",
  },
  plum: {
    block: "bg-plum text-card",
    eyebrow: "text-pink",
    frame: "bg-card",
  },
  magenta: {
    block: "bg-magenta text-magenta-foreground",
    eyebrow: "text-magenta-foreground/80",
    frame: "bg-card",
  },
};

/**
 * Hero banner carousel (owner-directed, DECISIONS D-012). Embla with autoplay that
 * stops on hover, focus, and interaction; explicit pause/play + prev/next + dots; runs
 * in the reading direction (RTL-aware); never autoplays under prefers-reduced-motion.
 */
export function HeroCarousel({ slides }: { slides: HeroSlide[] }) {
  const t = useTranslations("home");
  const router = useRouter();
  const direction = useDirection();
  const [api, setApi] = useState<CarouselApi>();
  const [current, setCurrent] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  // Lazy initializer: the plugin instance is created once, never during re-renders.
  const [autoplay] = useState(() =>
    Autoplay({
      // 8s: long enough to read a headline and reach the CTA without the banner
      // moving out from under you. 6s tested as hurried.
      delay: 8000,
      stopOnInteraction: false,
      stopOnMouseEnter: true,
      stopOnFocusIn: true,
    }),
  );
  // Crossfade instead of sliding cards: no seam or gap between slides.
  const [fade] = useState(() => Fade());
  const reducedMotion = useReducedMotion();
  const paused = userPaused || reducedMotion;

  useEffect(() => {
    if (!api) return;
    const onSelect = () => setCurrent(api.selectedScrollSnap());
    api.on("select", onSelect);
    api.on("reInit", onSelect);
    return () => {
      api.off("select", onSelect);
      api.off("reInit", onSelect);
    };
  }, [api]);

  // Drive the external plugin from state: reduced motion or the user's pause stops it.
  useEffect(() => {
    // The plugin has no engine until Embla hands us the api.
    if (!api) return;
    if (paused) autoplay.stop();
    else autoplay.play();
  }, [paused, autoplay, api]);

  function togglePlay() {
    if (reducedMotion) return; // reduced motion is authoritative
    setUserPaused((p) => !p);
  }

  return (
    <section
      aria-roledescription="carousel"
      aria-label={t("heroSlide", {
        current: current + 1,
        total: slides.length,
      })}
      className="mx-auto max-w-6xl px-4 pt-4 sm:pt-6"
    >
      <Carousel
        setApi={setApi}
        // `duration` is what embla-carousel-fade animates over (Embla's own unit,
        // roughly ms/10). The default 25 dissolves in a quarter-second and reads as a
        // flicker between two full-bleed colour blocks; 55 is a deliberate dissolve.
        opts={{ loop: true, direction, align: "start", duration: 55 }}
        plugins={[autoplay, fade]}
        className="group/hero"
      >
        <CarouselContent className="-ms-0">
          {slides.map((slide, index) => {
            const tone = TONE[slide.tone];
            return (
              <CarouselItem key={slide.key} className="ps-0">
                {/*
                  A pure opacity crossfade between two flat colour blocks reads as a
                  flicker — nothing moves, so nothing feels intentional. `data-active`
                  lets the incoming slide's copy settle upward and its media ease out
                  of a slow push-in. Transform and opacity only, motion-safe, so
                  reduced-motion users land straight on the final state.
                */}
                <article
                  data-active={index === current ? "true" : undefined}
                  className={cn(
                    "group/slide relative grid overflow-hidden rounded-3xl md:grid-cols-[1.1fr_0.9fr] md:h-[480px]",
                    tone.block,
                  )}
                >
                  <div className="relative z-10 flex flex-col items-start justify-center gap-4 p-8 sm:p-12 motion-safe:translate-y-2 motion-safe:transition-transform motion-safe:duration-700 motion-safe:ease-out motion-safe:group-data-[active=true]/slide:translate-y-0">
                    <p
                      className={cn(
                        "text-xs font-bold tracking-widest uppercase",
                        tone.eyebrow,
                      )}
                    >
                      {slide.eyebrow}
                    </p>
                    {index === current ? (
                      <WordReveal
                        text={slide.title}
                        className="font-display max-w-lg text-4xl leading-[1.2] sm:text-5xl lg:text-6xl"
                      />
                    ) : (
                      <h2 className="font-display max-w-lg text-4xl leading-[1.2] sm:text-5xl lg:text-6xl">
                        {slide.title}
                      </h2>
                    )}
                    <p className="max-w-md text-base opacity-90 sm:text-lg">
                      {slide.body}
                    </p>
                    <ShimmerButton
                      onClick={() => router.push(slide.href)}
                      background={
                        slide.tone === "plum" ? "var(--magenta)" : "var(--plum)"
                      }
                      shimmerColor="#F2ABCE"
                      className="mt-2 h-12 px-8 text-base font-semibold shadow-lg motion-reduce:[&_*]:animate-none"
                    >
                      {slide.cta}
                    </ShimmerButton>
                  </div>

                  <div className="relative flex h-80 items-center justify-center p-6 sm:h-96 sm:p-10 md:h-full">
                    {slide.video && (
                      <video
                        className="relative h-64 w-auto max-w-full rounded-2xl object-cover shadow-2xl sm:h-80 lg:h-[380px] aspect-[3/4] motion-safe:scale-[1.03] motion-safe:transition-transform motion-safe:duration-[1400ms] motion-safe:ease-out motion-safe:group-data-[active=true]/slide:scale-100"
                        poster={slide.video.poster}
                        autoPlay={!reducedMotion}
                        muted
                        loop
                        playsInline
                        preload="metadata"
                        aria-hidden="true"
                      >
                        {slide.video.sources.map((source) => (
                          <source
                            key={source.src}
                            src={source.src}
                            type={source.type}
                          />
                        ))}
                      </video>
                    )}
                    {slide.productImage && !slide.video && (
                      <div
                        className={cn(
                          "relative h-64 aspect-[4/5] overflow-hidden rounded-2xl shadow-2xl sm:h-80 lg:h-[380px] group-hover/hero:-rotate-1",
                          "motion-safe:scale-[1.03] motion-safe:transition-transform motion-safe:duration-[1400ms] motion-safe:ease-out motion-safe:group-data-[active=true]/slide:scale-100",
                          tone.frame,
                        )}
                      >
                        <Image
                          src={slide.productImage}
                          alt={slide.productAlt}
                          fill
                          sizes="256px"
                          className="object-cover"
                          priority
                        />
                      </div>
                    )}
                  </div>
                </article>
              </CarouselItem>
            );
          })}
        </CarouselContent>
      </Carousel>

      {/* Controls: arrows, dots, pause — all visible, all keyboard reachable */}
      <div className="mt-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          {slides.map((slide, i) => (
            <button
              key={slide.key}
              type="button"
              aria-label={t("heroSlide", {
                current: i + 1,
                total: slides.length,
              })}
              aria-current={i === current ? "true" : undefined}
              onClick={() => api?.scrollTo(i)}
              className={cn(
                "h-2.5 rounded-full transition-all",
                i === current
                  ? "w-7 bg-plum"
                  : "w-2.5 bg-plum/25 hover:bg-plum/50",
              )}
            />
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={togglePlay}
            aria-pressed={paused}
            aria-label={paused ? t("heroPlay") : t("heroPause")}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:text-magenta focus-visible:outline-2 focus-visible:outline-ring"
          >
            {paused ? (
              <Play size={14} weight="fill" aria-hidden="true" />
            ) : (
              <Pause size={14} weight="fill" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={() => api?.scrollPrev()}
            aria-label={t("heroPrev")}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:border-magenta hover:text-magenta focus-visible:outline-2 focus-visible:outline-ring"
          >
            <CaretLeft
              size={16}
              weight="bold"
              className="rtl:rotate-180"
              aria-hidden="true"
            />
          </button>
          <button
            type="button"
            onClick={() => api?.scrollNext()}
            aria-label={t("heroNext")}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:border-magenta hover:text-magenta focus-visible:outline-2 focus-visible:outline-ring"
          >
            <CaretRight
              size={16}
              weight="bold"
              className="rtl:rotate-180"
              aria-hidden="true"
            />
          </button>
        </div>
      </div>
    </section>
  );
}

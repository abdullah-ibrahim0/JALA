"use client";

import { CaretLeft, CaretRight } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  useCarousel,
} from "@/components/ui/carousel";
import { useDirection } from "@/components/ui/direction";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

function RailArrows() {
  const t = useTranslations("home");
  const { scrollPrev, scrollNext, canScrollPrev, canScrollNext } =
    useCarousel();
  const base =
    "flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:border-magenta hover:text-magenta disabled:opacity-35 disabled:hover:border-border disabled:hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring";
  return (
    <div className="hidden items-center gap-1.5 sm:flex">
      <button
        type="button"
        onClick={scrollPrev}
        disabled={!canScrollPrev}
        aria-label={t("railPrev")}
        className={base}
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
        onClick={scrollNext}
        disabled={!canScrollNext}
        aria-label={t("railNext")}
        className={base}
      >
        <CaretRight
          size={16}
          weight="bold"
          className="rtl:rotate-180"
          aria-hidden="true"
        />
      </button>
    </div>
  );
}

/**
 * Product rail (owner-directed look, DECISIONS D-012): Embla carousel with arrow
 * controls in the section header, swipe on touch, direction-aware, no autoplay.
 */
export function RailCarousel({
  title,
  href,
  seeAllLabel,
  children,
  className,
}: {
  title: string;
  href: string;
  seeAllLabel: string;
  children: React.ReactNode[];
  className?: string;
}) {
  const direction = useDirection();
  return (
    <Carousel
      opts={{
        align: "start",
        direction,
        slidesToScroll: "auto",
        containScroll: "trimSnaps",
      }}
      className={cn("mx-auto max-w-6xl px-4 py-8 sm:py-10", className)}
    >
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 className="font-display text-2xl sm:text-3xl">{title}</h2>
        <div className="flex items-center gap-3">
          <Link
            href={href}
            className="rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold text-magenta transition-colors hover:border-magenta"
          >
            {seeAllLabel}
          </Link>
          <RailArrows />
        </div>
      </div>
      <CarouselContent className="-ms-3">
        {children.map((child, i) => (
          <CarouselItem
            key={i}
            className="basis-[70%] ps-3 sm:basis-1/2 md:basis-1/3 lg:basis-1/4"
          >
            {child}
          </CarouselItem>
        ))}
      </CarouselContent>
    </Carousel>
  );
}

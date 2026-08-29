"use client";

import { CaretLeft, CaretRight } from "@phosphor-icons/react";
import gsap from "gsap";
import { getImageProps } from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { useDirection } from "@/components/ui/direction";
import { cn } from "@/lib/utils";

interface SkinRevealLabels {
  before: string;
  after: string;
  illustrative: string;
  hint: string;
  slider: string;
}

/**
 * The signature element (BRIEF §9): a drag-controlled skin reveal. One illustrative
 * photograph rendered twice — the top layer is the same image with a dulling filter,
 * clipped to the handle position; dragging uncovers the radiant original. Built in-house
 * after the registry candidate failed review (docs/DECISIONS.md D-009).
 *
 * - Pointer + touch drag (touch-action: pan-y keeps vertical page scroll working)
 * - Keyboard: the handle is a real slider (arrows, Home/End), RTL-aware
 * - Direction-aware: the "before" side is always the START side
 * - Labeled "Illustrative" visibly (§9 honesty constraint); copy never claims cures
 * - prefers-reduced-motion: no intro nudge, still fully interactive
 * - Art-directed sources: portrait crop on phones via <picture>
 */
export function SkinReveal({
  src,
  mobileSrc,
  alt,
  labels,
  className,
}: {
  src: string;
  mobileSrc?: string;
  alt: string;
  labels: SkinRevealLabels;
  className?: string;
}) {
  const direction = useDirection();
  const rtl = direction === "rtl";
  const containerRef = useRef<HTMLDivElement>(null);
  const interactedRef = useRef(false);
  const [percent, setPercent] = useState(55);
  const [dragging, setDragging] = useState(false);
  const [interacted, setInteracted] = useState(false);

  const percentFromClientX = useCallback(
    (clientX: number, fallback: number) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect || rect.width === 0) return fallback;
      const ratio = rtl
        ? (rect.right - clientX) / rect.width
        : (clientX - rect.left) / rect.width;
      return Math.round(Math.min(100, Math.max(0, ratio * 100)));
    },
    [rtl],
  );

  function markInteracted() {
    if (!interactedRef.current) {
      interactedRef.current = true;
      setInteracted(true);
    }
  }

  // One gentle nudge on load so the affordance is discovered — the single
  // orchestrated moment (BRIEF §4.3). Skipped under reduced motion.
  useEffect(() => {
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const proxy = { p: 55 };
      const tween = gsap.to(proxy, {
        p: 70,
        duration: 0.9,
        delay: 0.9,
        ease: "power2.inOut",
        yoyo: true,
        repeat: 1,
        onUpdate: () => {
          if (!interactedRef.current) setPercent(Math.round(proxy.p));
        },
      });
      return () => tween.kill();
    });
    return () => mm.revert();
  }, []);

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    markInteracted();
    containerRef.current?.setPointerCapture(event.pointerId);
    setDragging(true);
    setPercent((p) => percentFromClientX(event.clientX, p));
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (!dragging) return;
    setPercent((p) => percentFromClientX(event.clientX, p));
  }

  function endDrag(event: React.PointerEvent<HTMLDivElement>) {
    if (containerRef.current?.hasPointerCapture(event.pointerId)) {
      containerRef.current.releasePointerCapture(event.pointerId);
    }
    setDragging(false);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLButtonElement>) {
    // Visual right always moves the handle right; in RTL that lowers the percent.
    const visualSign = rtl ? -1 : 1;
    let next: number | null = null;
    switch (event.key) {
      case "ArrowRight":
        next = percent + 3 * visualSign;
        break;
      case "ArrowLeft":
        next = percent - 3 * visualSign;
        break;
      case "ArrowUp":
        next = percent + 3;
        break;
      case "ArrowDown":
        next = percent - 3;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = 100;
        break;
      default:
        return;
    }
    event.preventDefault();
    markInteracted();
    setPercent(Math.min(100, Math.max(0, next)));
  }

  const sizes = "(max-width: 1024px) 100vw, 60vw";
  const { props: desktop } = getImageProps({
    alt,
    src,
    fill: true,
    sizes,
    priority: true,
  });
  const { props: mobile } = getImageProps({
    alt,
    src: mobileSrc ?? src,
    fill: true,
    sizes: "100vw",
    priority: true,
  });
  const clip = rtl
    ? `inset(0 0 0 ${100 - percent}%)`
    : `inset(0 ${100 - percent}% 0 0)`;

  return (
    <div
      ref={containerRef}
      className={cn(
        "relative aspect-[4/5] w-full select-none overflow-hidden rounded-2xl bg-surface-blush shadow-lg sm:aspect-[5/4] lg:aspect-[4/5]",
        dragging ? "cursor-grabbing" : "cursor-grab",
        className,
      )}
      style={{ touchAction: "pan-y" }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      {/* AFTER — the untouched photograph */}
      <picture>
        <source media="(max-width: 640px)" srcSet={mobile.srcSet} />
        <img
          {...desktop}
          alt={alt}
          className="object-cover"
          draggable={false}
        />
      </picture>

      {/* BEFORE — same photograph, dulled, clipped to the handle */}
      <div
        aria-hidden="true"
        className="absolute inset-0 will-change-[clip-path]"
        style={{ clipPath: clip }}
      >
        <picture>
          <source media="(max-width: 640px)" srcSet={mobile.srcSet} />
          <img
            {...desktop}
            alt=""
            className="object-cover [filter:saturate(0.45)_contrast(0.9)_brightness(0.93)_sepia(0.16)]"
            draggable={false}
          />
        </picture>
      </div>

      {/* Divider line */}
      <div
        aria-hidden="true"
        className="absolute inset-y-0 w-0.5 bg-background/95 shadow-[0_0_0_1px_rgba(42,21,32,0.12)]"
        style={{ insetInlineStart: `calc(${percent}% - 1px)` }}
      />

      {/* Handle — a real slider for keyboard users */}
      <button
        type="button"
        role="slider"
        aria-label={labels.slider}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-orientation="horizontal"
        onKeyDown={onKeyDown}
        className="absolute top-1/2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-background text-primary shadow-lg ring-2 ring-primary/40 transition-shadow hover:shadow-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        style={{ insetInlineStart: `calc(${percent}% - 24px)` }}
      >
        <CaretLeft size={14} weight="bold" aria-hidden="true" />
        <CaretRight size={14} weight="bold" aria-hidden="true" />
      </button>

      {/* Labels: before on the START side, after on the END side */}
      <span className="absolute start-3 top-3 rounded-full bg-background/90 px-2.5 py-1 text-xs font-semibold text-foreground">
        {labels.before}
      </span>
      <span className="absolute end-3 top-3 rounded-full bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground">
        {labels.after}
      </span>
      <span className="absolute bottom-3 start-3 rounded-full bg-foreground/75 px-2.5 py-1 text-xs font-medium text-background">
        {labels.illustrative}
      </span>
      {!interacted && (
        <span
          aria-hidden="true"
          className="absolute bottom-3 end-3 rounded-full bg-background/90 px-2.5 py-1 text-xs font-medium text-foreground motion-safe:animate-pulse"
        >
          {labels.hint}
        </span>
      )}
    </div>
  );
}

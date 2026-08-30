"use client";

import gsap from "gsap";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

const SESSION_KEY = "jala-wordmark-played";

/**
 * JALA wordmark: heavy geometric letters in magenta with a dress-pink "petal" mark that
 * dots the last letter. On the first page of a session the letters rise in one by one
 * and the petal blooms (calm, ~1s total); later navigations render instantly.
 * Reduced motion: no animation. Logos never mirror (BRIEF §13.4) — the Latin mark is
 * used in both locales; the Arabic name lives in copy, not the mark.
 */
export function Wordmark({
  size = "md",
  tone = "magenta",
  animate = true,
  className,
}: {
  size?: "sm" | "md" | "lg";
  tone?: "magenta" | "light";
  animate?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !animate) return;
    let played = false;
    try {
      played = window.sessionStorage.getItem(SESSION_KEY) === "1";
    } catch {
      played = false;
    }
    if (played) return;
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const letters = el.querySelectorAll<HTMLElement>("[data-letter]");
      const petal = el.querySelector<HTMLElement>("[data-petal]");
      const tl = gsap.timeline({
        defaults: { ease: "power3.out" },
        onComplete: () => {
          try {
            window.sessionStorage.setItem(SESSION_KEY, "1");
          } catch {
            // private mode — plays again next load, harmless
          }
        },
      });
      tl.from(letters, { y: 18, opacity: 0, duration: 0.6, stagger: 0.07 });
      if (petal) {
        tl.from(
          petal,
          { scale: 0, opacity: 0, duration: 0.5, ease: "back.out(2)" },
          "-=0.25",
        );
      }
      return () => tl.kill();
    });
    return () => mm.revert();
  }, [animate]);

  const sizes = {
    sm: "text-xl",
    md: "text-2xl",
    lg: "text-4xl",
  } as const;

  return (
    <span
      ref={ref}
      dir="ltr"
      aria-label="JALA"
      role="img"
      className={cn(
        "relative inline-flex items-baseline font-display leading-none tracking-[-0.04em] select-none",
        sizes[size],
        tone === "magenta" ? "text-magenta" : "text-card",
        className,
      )}
    >
      {["J", "A", "L", "A"].map((letter, i) => (
        <span
          key={i}
          data-letter
          aria-hidden="true"
          className={cn("inline-block font-extrabold", i === 3 && "relative")}
        >
          {letter}
          {i === 3 && (
            <span
              data-petal
              aria-hidden="true"
              className="absolute -top-[0.18em] -end-[0.28em] block h-[0.34em] w-[0.34em] rounded-full bg-pink shadow-[0_0_0_0.12em_var(--pink)]/20 ring-2 ring-card"
            />
          )}
        </span>
      ))}
    </span>
  );
}

"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect, useRef } from "react";

gsap.registerPlugin(ScrollTrigger);

/**
 * Scroll-reveal per design-system/jala/MASTER.md motion spec.
 * - `stagger`: children marked `data-reveal-item` rise in a wave
 *   (0.4s, back.out(1.4), 60ms each — the MASTER "Stagger List" preset).
 * - otherwise: the subtle tier — fade + 12px rise, 350ms, power1.out.
 * Transform/opacity only; layout never shifts. Under prefers-reduced-motion the
 * final state renders immediately (gsap.matchMedia). SSR HTML stays fully visible
 * for crawlers — the hidden initial state is applied only after hydration.
 */
export function Reveal({
  children,
  stagger = false,
  className,
  as: Tag = "div",
}: {
  children: React.ReactNode;
  stagger?: boolean;
  className?: string;
  as?: "div" | "section" | "ul";
}) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const targets = stagger
        ? Array.from(el.querySelectorAll<HTMLElement>("[data-reveal-item]"))
        : [el];
      if (targets.length === 0) return;
      const tween = stagger
        ? gsap.from(targets, {
            opacity: 0,
            y: 16,
            scale: 0.96,
            duration: 0.4,
            ease: "back.out(1.4)",
            stagger: { each: 0.06, from: "start", grid: "auto" },
            scrollTrigger: { trigger: el, start: "top 88%", once: true },
          })
        : gsap.from(targets, {
            opacity: 0,
            y: 12,
            duration: 0.35,
            ease: "power1.out",
            scrollTrigger: { trigger: el, start: "top 90%", once: true },
          });
      return () => {
        tween.scrollTrigger?.kill();
        tween.kill();
      };
    });
    return () => mm.revert();
  }, [stagger]);

  const Component = Tag as React.ElementType;
  return (
    <Component ref={ref} className={className}>
      {children}
    </Component>
  );
}

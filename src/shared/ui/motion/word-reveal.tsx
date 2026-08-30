"use client";

import gsap from "gsap";
import { useEffect, useRef } from "react";

/**
 * Headline word-stagger (skill motion tier "Standard"): each word rises and fades in,
 * 50 ms apart, once, on mount. Words are split manually — no SplitText plugin, no DOM
 * gymnastics on paragraphs (headline-length copy only). Reduced motion renders the final
 * state immediately (gsap.matchMedia). Word order is untouched, so RTL text is safe.
 */
export function WordReveal({
  text,
  as: Tag = "h2",
  className,
  delay = 0.1,
}: {
  text: string;
  as?: "h1" | "h2" | "p";
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const words = el.querySelectorAll<HTMLElement>("[data-word]");
      const tween = gsap.from(words, {
        y: 28,
        opacity: 0,
        duration: 0.7,
        ease: "power3.out",
        stagger: 0.05,
        delay,
      });
      return () => tween.kill();
    });
    return () => mm.revert();
  }, [text, delay]);

  const Component = Tag as React.ElementType;
  return (
    <Component ref={ref} className={className}>
      {text.split(" ").map((word, i) => (
        // A real space between inline-blocks — whitespace INSIDE an inline-block
        // is trimmed, which glued the words together.
        <span key={`${word}-${i}`}>
          {i > 0 ? " " : null}
          {/* No overflow clip: Arabic descenders (Alexandria) sit well below the
              baseline and were being cut off. The words simply rise into place. */}
          <span className="inline-block align-baseline">
            <span data-word className="inline-block">
              {word}
            </span>
          </span>
        </span>
      ))}
    </Component>
  );
}

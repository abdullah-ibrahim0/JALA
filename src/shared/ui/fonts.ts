import { Plus_Jakarta_Sans, Tajawal } from "next/font/google";

/**
 * Type system v4 (owner pick, 2026-09-02):
 * - Plus Jakarta Sans — Latin display + body, variable 200–800
 * - Tajawal — Arabic display + body (300/400/700/800)
 *
 * Third Arabic face this project has shipped: Alexandria was rejected as too blocky,
 * then Almarai, and the owner chose Tajawal from a live specimen of the storefront set
 * in three candidates. It is the most geometric of them — round bowls, tight joins —
 * which is what makes it sit with Jakarta's geometry and the pink palette.
 *
 * Weights match what the components ask for; Tajawal carries all four, so headings keep
 * their 800 (IBM Plex Sans Arabic, the runner-up, stops at 700).
 *
 * One stack, weights carry hierarchy. Per-subset unicode-range means each locale only
 * downloads its own glyphs (BRIEF §4.2). Arabic tracking is zeroed and leading raised in
 * globals.css — that is load-bearing, not cosmetic.
 */
export const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--font-latin",
});

export const tajawal = Tajawal({
  subsets: ["arabic"],
  weight: ["300", "400", "700", "800"],
  display: "swap",
  variable: "--font-arabic",
});

export const fontVariables = [jakarta.variable, tajawal.variable].join(" ");

import { Almarai, Plus_Jakarta_Sans } from "next/font/google";

/**
 * Type system v3 (owner rejected Alexandria as too blocky, 2026-09-01):
 * - Plus Jakarta Sans — Latin display + body, variable 200–800 (skill "Premium Sans" tier)
 * - Almarai — Arabic display + body (300/400/700/800), soft-luxury MENA retail staple;
 *   its rounded terminals sit naturally beside Jakarta's geometry
 * One stack, weights carry hierarchy. Per-subset unicode-range means each locale only
 * downloads its own glyphs (BRIEF §4.2).
 */
export const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--font-latin",
});

export const almarai = Almarai({
  subsets: ["arabic"],
  weight: ["300", "400", "700", "800"],
  display: "swap",
  variable: "--font-arabic",
});

export const fontVariables = [jakarta.variable, almarai.variable].join(" ");

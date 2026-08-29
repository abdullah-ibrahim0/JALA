import { Alexandria, Plus_Jakarta_Sans } from "next/font/google";

/**
 * Type system v2 (owner-directed redesign, DECISIONS D-012):
 * - Plus Jakarta Sans — Latin display + body, variable 200–800 (skill "Premium Sans" tier)
 * - Alexandria — Arabic display + body, variable 100–900, geometric, designed to sit
 *   beside a Latin geometric sans; also carries Latin glyphs so mixed strings harmonize
 * One stack, weights carry hierarchy. Per-subset unicode-range means each locale only
 * downloads its own glyphs (BRIEF §4.2).
 */
export const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--font-latin",
});

export const alexandria = Alexandria({
  subsets: ["arabic"],
  display: "swap",
  variable: "--font-arabic",
});

export const fontVariables = [jakarta.variable, alexandria.variable].join(" ");

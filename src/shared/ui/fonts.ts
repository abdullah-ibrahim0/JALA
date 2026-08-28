import {
  Cormorant,
  IBM_Plex_Sans,
  IBM_Plex_Sans_Arabic,
  Reem_Kufi,
} from "next/font/google";

/**
 * Type system per design-system/jala/MASTER.md:
 * - Display: Cormorant (Latin) + Reem Kufi (Arabic) — per-glyph fallback via unicode-range.
 * - Body/UI: IBM Plex Sans + IBM Plex Sans Arabic — foundry siblings, optical parity.
 * next/font self-hosts with per-subset unicode-range, so each script downloads only
 * its own glyphs (BRIEF §4.2 font-splitting requirement).
 */
export const cormorant = Cormorant({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-cormorant",
});

export const reemKufi = Reem_Kufi({
  subsets: ["arabic"],
  display: "swap",
  variable: "--font-reem-kufi",
});

export const plexSans = IBM_Plex_Sans({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--font-plex",
});

export const plexSansArabic = IBM_Plex_Sans_Arabic({
  weight: ["400", "500", "600", "700"],
  subsets: ["arabic"],
  display: "swap",
  variable: "--font-plex-arabic",
});

export const fontVariables = [
  cormorant.variable,
  reemKufi.variable,
  plexSans.variable,
  plexSansArabic.variable,
].join(" ");

/** Skin-concern slugs used by `/concern/[slug]`, product tags and the admin form. Labels live in messages `concerns.*`. */
export const SKIN_CONCERNS = [
  "acne",
  "pigmentation",
  "dryness",
  "aging",
  "sensitivity",
  "oiliness",
] as const;
export type SkinConcern = (typeof SKIN_CONCERNS)[number];

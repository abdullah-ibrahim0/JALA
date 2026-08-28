/**
 * Price & promotion calculation — the single tested source (BRIEF §14.3).
 * The same rules are mirrored by the server-side order-total function in
 * supabase/schema.sql; the client value is display-only, the DB value is authoritative.
 *
 * Stacking policy (documented, deliberate): promotions never stack. When several
 * promotions cover a variant, the customer gets the single best (lowest) price.
 */

export type PromotionScope = "all" | "product" | "brand" | "category";
export type PromotionType = "percent" | "fixed";

export interface Promotion {
  id: string;
  type: PromotionType;
  /** percent: 1–100; fixed: EGP amount taken off the unit price */
  value: number;
  scope: PromotionScope;
  /** product/brand/category id when scope is not "all" */
  targetId: string | null;
  startsAt: string | null;
  endsAt: string | null;
  active: boolean;
}

export interface PriceableVariant {
  priceEgp: number;
  compareAtPriceEgp: number | null;
}

export interface PriceableProduct {
  id: string;
  brandId: string;
  categoryId: string;
}

export interface EffectivePrice {
  /** what she pays per unit */
  finalEgp: number;
  /** strikethrough baseline, when there is a real saving */
  compareAtEgp: number | null;
  /** rounded % off shown on the badge, null when no saving */
  discountPercent: number | null;
  appliedPromotionId: string | null;
}

export function promotionApplies(
  promo: Promotion,
  product: PriceableProduct,
  now: Date,
): boolean {
  if (!promo.active) return false;
  if (promo.startsAt && new Date(promo.startsAt) > now) return false;
  if (promo.endsAt && new Date(promo.endsAt) < now) return false;
  switch (promo.scope) {
    case "all":
      return true;
    case "product":
      return promo.targetId === product.id;
    case "brand":
      return promo.targetId === product.brandId;
    case "category":
      return promo.targetId === product.categoryId;
  }
}

function discountedUnitPrice(price: number, promo: Promotion): number {
  const discounted =
    promo.type === "percent"
      ? price * (1 - promo.value / 100)
      : price - promo.value;
  // Prices are whole EGP; never below zero.
  return Math.max(0, Math.round(discounted));
}

export function computeEffectivePrice(
  variant: PriceableVariant,
  product: PriceableProduct,
  promotions: readonly Promotion[],
  now: Date = new Date(),
): EffectivePrice {
  const base = variant.priceEgp;
  let best: { finalEgp: number; promotionId: string } | null = null;

  for (const promo of promotions) {
    if (!promotionApplies(promo, product, now)) continue;
    const candidate = discountedUnitPrice(base, promo);
    if (candidate < (best?.finalEgp ?? base)) {
      best = { finalEgp: candidate, promotionId: promo.id };
    }
  }

  const finalEgp = best?.finalEgp ?? base;
  // The honest strikethrough baseline: the variant's own compare-at price when it is
  // genuinely higher, otherwise the pre-promotion price. Never invent a saving.
  const baseline = Math.max(variant.compareAtPriceEgp ?? 0, base);
  const compareAtEgp = baseline > finalEgp ? baseline : null;

  return {
    finalEgp,
    compareAtEgp,
    discountPercent:
      compareAtEgp !== null
        ? Math.round(((compareAtEgp - finalEgp) / compareAtEgp) * 100)
        : null,
    appliedPromotionId: best?.promotionId ?? null,
  };
}

/** `From LE 65` range support: lowest effective price across a product's variants. */
export function lowestEffectivePrice(
  variants: readonly PriceableVariant[],
  product: PriceableProduct,
  promotions: readonly Promotion[],
  now: Date = new Date(),
): EffectivePrice | null {
  let lowest: EffectivePrice | null = null;
  for (const variant of variants) {
    const price = computeEffectivePrice(variant, product, promotions, now);
    if (!lowest || price.finalEgp < lowest.finalEgp) lowest = price;
  }
  return lowest;
}

export function computeShipping(
  subtotalEgp: number,
  zoneFeeEgp: number,
  freeShippingThresholdEgp: number | null,
): number {
  if (
    freeShippingThresholdEgp !== null &&
    subtotalEgp >= freeShippingThresholdEgp
  ) {
    return 0;
  }
  return zoneFeeEgp;
}

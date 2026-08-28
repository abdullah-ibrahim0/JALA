import { describe, expect, it } from "vitest";
import {
  computeEffectivePrice,
  computeShipping,
  lowestEffectivePrice,
  type Promotion,
} from "./pricing";

const product = { id: "p1", brandId: "b1", categoryId: "c1" };
const now = new Date("2026-08-28T12:00:00Z");

function promo(overrides: Partial<Promotion>): Promotion {
  return {
    id: "promo1",
    type: "percent",
    value: 10,
    scope: "all",
    targetId: null,
    startsAt: null,
    endsAt: null,
    active: true,
    ...overrides,
  };
}

describe("computeEffectivePrice", () => {
  it("returns base price with no promotions and no fake compare-at", () => {
    const r = computeEffectivePrice(
      { priceEgp: 500, compareAtPriceEgp: null },
      product,
      [],
      now,
    );
    expect(r).toEqual({
      finalEgp: 500,
      compareAtEgp: null,
      discountPercent: null,
      appliedPromotionId: null,
    });
  });

  it("applies a percent promotion and rounds to whole EGP", () => {
    const r = computeEffectivePrice(
      { priceEgp: 499, compareAtPriceEgp: null },
      product,
      [promo({ value: 15 })],
      now,
    );
    expect(r.finalEgp).toBe(424); // 499 * 0.85 = 424.15 → 424
    expect(r.compareAtEgp).toBe(499);
    expect(r.appliedPromotionId).toBe("promo1");
  });

  it("applies a fixed promotion and never goes below zero", () => {
    const r = computeEffectivePrice(
      { priceEgp: 100, compareAtPriceEgp: null },
      product,
      [promo({ type: "fixed", value: 150 })],
      now,
    );
    expect(r.finalEgp).toBe(0);
  });

  it("picks the single BEST promotion — no stacking (documented policy)", () => {
    const r = computeEffectivePrice(
      { priceEgp: 1000, compareAtPriceEgp: null },
      product,
      [
        promo({ id: "small", value: 10 }),
        promo({ id: "big", value: 25 }),
        promo({ id: "fixed50", type: "fixed", value: 50 }),
      ],
      now,
    );
    expect(r.finalEgp).toBe(750);
    expect(r.appliedPromotionId).toBe("big");
  });

  it("ignores expired, future, and inactive promotions", () => {
    const r = computeEffectivePrice(
      { priceEgp: 200, compareAtPriceEgp: null },
      product,
      [
        promo({ id: "expired", endsAt: "2026-08-01T00:00:00Z" }),
        promo({ id: "future", startsAt: "2026-09-01T00:00:00Z" }),
        promo({ id: "inactive", active: false }),
      ],
      now,
    );
    expect(r.finalEgp).toBe(200);
    expect(r.appliedPromotionId).toBeNull();
  });

  it("scopes promotions to product / brand / category correctly", () => {
    const variant = { priceEgp: 300, compareAtPriceEgp: null };
    const byProduct = promo({ id: "byP", scope: "product", targetId: "p1" });
    const byBrand = promo({ id: "byB", scope: "brand", targetId: "b1" });
    const wrongTarget = promo({
      id: "other",
      scope: "product",
      targetId: "px",
      value: 90,
    });
    expect(
      computeEffectivePrice(variant, product, [byProduct], now)
        .appliedPromotionId,
    ).toBe("byP");
    expect(
      computeEffectivePrice(variant, product, [byBrand], now)
        .appliedPromotionId,
    ).toBe("byB");
    expect(
      computeEffectivePrice(variant, product, [wrongTarget], now)
        .appliedPromotionId,
    ).toBeNull();
  });

  it("uses the variant compare-at price as the honest strikethrough baseline", () => {
    const r = computeEffectivePrice(
      { priceEgp: 400, compareAtPriceEgp: 550 },
      product,
      [],
      now,
    );
    expect(r.compareAtEgp).toBe(550);
    expect(r.discountPercent).toBe(27);
  });

  it("ignores a compare-at price that is not actually higher", () => {
    const r = computeEffectivePrice(
      { priceEgp: 400, compareAtPriceEgp: 400 },
      product,
      [],
      now,
    );
    expect(r.compareAtEgp).toBeNull();
    expect(r.discountPercent).toBeNull();
  });
});

describe("lowestEffectivePrice (From LE 65 ranges)", () => {
  it("returns the cheapest variant's effective price", () => {
    const r = lowestEffectivePrice(
      [
        { priceEgp: 120, compareAtPriceEgp: null },
        { priceEgp: 65, compareAtPriceEgp: null },
        { priceEgp: 90, compareAtPriceEgp: null },
      ],
      product,
      [],
      now,
    );
    expect(r?.finalEgp).toBe(65);
  });

  it("returns null for a product with no variants (schema forbids it anyway)", () => {
    expect(lowestEffectivePrice([], product, [], now)).toBeNull();
  });
});

describe("computeShipping", () => {
  it("charges the zone fee below the threshold", () => {
    expect(computeShipping(1000, 60, 1500)).toBe(60);
  });
  it("is free at or above the threshold", () => {
    expect(computeShipping(1500, 60, 1500)).toBe(0);
    expect(computeShipping(2000, 60, 1500)).toBe(0);
  });
  it("charges the fee when no threshold is configured", () => {
    expect(computeShipping(99999, 60, null)).toBe(60);
  });
});

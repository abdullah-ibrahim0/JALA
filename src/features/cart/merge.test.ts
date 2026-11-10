import { describe, expect, it } from "vitest";
import { mergeCarts } from "./merge";
import type { CartItem } from "./types";

function item(variantId: string, quantity: number, name = "Product"): CartItem {
  return {
    variantId,
    productSlug: `slug-${variantId}`,
    nameEn: name,
    nameAr: null,
    brandName: "Brand",
    variantLabelEn: "50 ml",
    variantLabelAr: null,
    imagePath: null,
    unitPriceEgp: 100,
    quantity,
  };
}

describe("mergeCarts (BRIEF §7.1 — union, sum, no loss, no dupes)", () => {
  it("sums quantities for lines present on both sides", () => {
    const merged = mergeCarts([item("a", 2)], [item("a", 3)]);
    expect(merged).toHaveLength(1);
    expect(merged[0].quantity).toBe(5);
  });

  it("keeps local-only lines", () => {
    const merged = mergeCarts([item("a", 1)], []);
    expect(merged).toHaveLength(1);
    expect(merged[0].variantId).toBe("a");
  });

  it("keeps server-only lines", () => {
    const merged = mergeCarts([], [item("b", 4)]);
    expect(merged).toHaveLength(1);
    expect(merged[0].quantity).toBe(4);
  });

  it("unions disjoint carts with nothing lost in either direction", () => {
    const merged = mergeCarts(
      [item("a", 1), item("b", 2)],
      [item("c", 3), item("d", 4)],
    );
    expect(merged).toHaveLength(4);
    expect(merged.map((i) => i.variantId).sort()).toEqual(["a", "b", "c", "d"]);
  });

  it("never produces duplicate variant lines", () => {
    const merged = mergeCarts(
      [item("a", 1), item("b", 1)],
      [item("b", 1), item("c", 1)],
    );
    const ids = merged.map((i) => i.variantId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("prefers the local (newer) display snapshot on conflict", () => {
    const merged = mergeCarts(
      [item("a", 1, "New Name")],
      [item("a", 1, "Stale Name")],
    );
    expect(merged[0].nameEn).toBe("New Name");
    expect(merged[0].quantity).toBe(2);
  });

  it("both empty → empty", () => {
    expect(mergeCarts([], [])).toEqual([]);
  });
});

describe("mergeCarts repeat sync", () => {
  it("does not double lines on later syncs, and caps inflated quantities", () => {
    const line = { variantId: "v", productSlug: "p", nameEn: "P", nameAr: null, brandName: "B", variantLabelEn: "", variantLabelAr: null, imagePath: null, unitPriceEgp: 1 };
    expect(mergeCarts([{ ...line, quantity: 3 }], [{ ...line, quantity: 3 }], "max")[0].quantity).toBe(3);
    expect(mergeCarts([{ ...line, quantity: 67802764 }], [], "max")[0].quantity).toBe(20);
  });
});

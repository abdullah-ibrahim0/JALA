import { describe, expect, it } from "vitest";
import { formatDate, formatPhone, formatPrice } from "./format";

describe("formatPrice (BRIEF §13.8: Latin digits, identical in both locales)", () => {
  it("formats whole EGP amounts with thousands separators", () => {
    expect(formatPrice(1250)).toBe("LE 1,250");
    expect(formatPrice(65)).toBe("LE 65");
    expect(formatPrice(0)).toBe("LE 0");
  });

  it("keeps two decimals only for fractional amounts", () => {
    expect(formatPrice(99.5)).toBe("LE 99.50");
  });

  it("never emits Arabic-Indic digits", () => {
    expect(formatPrice(1250)).not.toMatch(/[٠-٩]/);
  });
});

describe("formatPhone", () => {
  it("groups the canonical 11-digit number for display", () => {
    expect(formatPhone("01012398333")).toBe("010 1239 8333");
  });

  it("returns non-canonical input unchanged", () => {
    expect(formatPhone("12345")).toBe("12345");
  });
});

describe("formatDate", () => {
  it("uses Latin digits in Arabic dates", () => {
    const formatted = formatDate(new Date("2026-08-28"), "ar");
    expect(formatted).not.toMatch(/[٠-٩]/);
    expect(formatted).toMatch(/2026/);
  });
});

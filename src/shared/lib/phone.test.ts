import { describe, expect, it } from "vitest";
import {
  isValidEgyptianMobile,
  normalizeEgyptianMobile,
  whatsappLink,
} from "./phone";

describe("normalizeEgyptianMobile (BRIEF §7.2 + §14.6)", () => {
  it("accepts the canonical form", () => {
    expect(normalizeEgyptianMobile("01012398333")).toBe("01012398333");
  });

  it("accepts paste with spaces", () => {
    expect(normalizeEgyptianMobile("010 1239 8333")).toBe("01012398333");
  });

  it("accepts +20 international prefix", () => {
    expect(normalizeEgyptianMobile("+20 10 1239 8333")).toBe("01012398333");
    expect(normalizeEgyptianMobile("+201012398333")).toBe("01012398333");
  });

  it("accepts 0020 and bare 20 prefixes", () => {
    expect(normalizeEgyptianMobile("00201012398333")).toBe("01012398333");
    expect(normalizeEgyptianMobile("201012398333")).toBe("01012398333");
  });

  it("accepts dashes and parentheses", () => {
    expect(normalizeEgyptianMobile("(010) 1239-8333")).toBe("01012398333");
  });

  it("accepts Arabic-Indic digits — customers paste them", () => {
    expect(normalizeEgyptianMobile("٠١٠١٢٣٩٨٣٣٣")).toBe("01012398333");
  });

  it("accepts all four carrier prefixes and only those", () => {
    expect(isValidEgyptianMobile("01012345678")).toBe(true); // Vodafone
    expect(isValidEgyptianMobile("01112345678")).toBe(true); // Etisalat
    expect(isValidEgyptianMobile("01212345678")).toBe(true); // Orange
    expect(isValidEgyptianMobile("01512345678")).toBe(true); // WE
    expect(isValidEgyptianMobile("01312345678")).toBe(false);
  });

  it("rejects landlines, short numbers, and non-numbers", () => {
    expect(normalizeEgyptianMobile("0223456789")).toBeNull();
    expect(normalizeEgyptianMobile("0101239833")).toBeNull(); // 10 digits
    expect(normalizeEgyptianMobile("010123983334")).toBeNull(); // 12 digits
    expect(normalizeEgyptianMobile("not a phone")).toBeNull();
    expect(normalizeEgyptianMobile("")).toBeNull();
  });
});

describe("whatsappLink", () => {
  it("builds the international wa.me link", () => {
    expect(whatsappLink("01012398333")).toBe("https://wa.me/201012398333");
  });

  it("URL-encodes the prefilled message, Arabic included", () => {
    const link = whatsappLink("01012398333", "طلب رقم JLA-1024");
    expect(link).toContain("https://wa.me/201012398333?text=");
    expect(decodeURIComponent(link.split("text=")[1])).toBe(
      "طلب رقم JLA-1024",
    );
  });
});

import { describe, expect, it } from "vitest";
import { ADMIN_NAV, MOBILE_PRIMARY, mobileReachableKeys } from "./nav";

/**
 * The bug this guards: the admin used to expose its nav on phones through a fixed
 * bottom bar only. At ten enabled pages the grid gave each tab 39px on a 390px
 * screen, and Categories, Offers, Homepage, Shipping and Settings had nowhere to
 * render at all — the owner could not reach them from a phone.
 */
describe("admin navigation", () => {
  const allKeys = ADMIN_NAV.map((i) => i.key);

  it("keeps every enabled page reachable on a phone", () => {
    expect(mobileReachableKeys(allKeys).sort()).toEqual([...allKeys].sort());
  });

  it("keeps every enabled page reachable for a reduced nav", () => {
    const subset = ["dashboard", "orders", "settings"];
    expect(mobileReachableKeys(subset).sort()).toEqual([...subset].sort());
  });

  it("never claims a page the deployment has disabled", () => {
    expect(mobileReachableKeys(["dashboard"])).toEqual(["dashboard"]);
  });

  it("bottom tabs are real nav entries", () => {
    for (const key of MOBILE_PRIMARY) expect(allKeys).toContain(key);
  });

  it("bottom tabs stay within the five-item limit", () => {
    // Four tabs plus the "More" trigger — Material's bottom-nav maximum.
    expect(MOBILE_PRIMARY.length).toBeLessThanOrEqual(4);
  });

  it("has no duplicate keys or hrefs", () => {
    expect(new Set(allKeys).size).toBe(allKeys.length);
    const hrefs = ADMIN_NAV.map((i) => i.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });
});

import { describe, expect, it } from "vitest";
import { mergeWishlists } from "./merge-wishlist";

/**
 * Signing in must never lose a saved product. These are the cases that actually
 * happen: a guest saves things then makes an account, a returning shopper signs in on
 * a fresh phone, and the same person hearts the same product on two devices.
 */
describe("mergeWishlists", () => {
  it("keeps everything a guest saved before signing up", () => {
    expect(mergeWishlists(["a", "b"], [])).toEqual(["a", "b"]);
  });

  it("restores the account's list on a device that has none", () => {
    expect(mergeWishlists([], ["a", "b"])).toEqual(["a", "b"]);
  });

  it("unions both sides without duplicating the overlap", () => {
    expect(mergeWishlists(["b", "c"], ["a", "b"])).toEqual(["a", "b", "c"]);
  });

  it("collapses duplicates already present on one side", () => {
    expect(mergeWishlists(["a", "a"], ["a"])).toEqual(["a"]);
  });

  it("puts the account's existing order first, so the list is stable", () => {
    expect(mergeWishlists(["z"], ["a", "b"])).toEqual(["a", "b", "z"]);
  });

  it("is idempotent — merging a merged list changes nothing", () => {
    const once = mergeWishlists(["b"], ["a"]);
    expect(mergeWishlists(once, once)).toEqual(once);
  });

  it("never mutates its inputs", () => {
    const local = ["a"];
    const server = ["b"];
    mergeWishlists(local, server);
    expect(local).toEqual(["a"]);
    expect(server).toEqual(["b"]);
  });
});

import { describe, expect, it } from "vitest";
import {
  canTransitionFulfillment,
  canTransitionPayment,
  nextFulfillmentStates,
} from "./order-status";

describe("payment state machine", () => {
  it("follows unpaid → proof_submitted → verified", () => {
    expect(canTransitionPayment("unpaid", "proof_submitted")).toBe(true);
    expect(canTransitionPayment("proof_submitted", "verified")).toBe(true);
  });

  it("allows re-submission after rejection", () => {
    expect(canTransitionPayment("proof_submitted", "rejected")).toBe(true);
    expect(canTransitionPayment("rejected", "proof_submitted")).toBe(true);
  });

  it("blocks illegal jumps", () => {
    expect(canTransitionPayment("unpaid", "verified")).toBe(false);
    expect(canTransitionPayment("verified", "rejected")).toBe(false);
    expect(canTransitionPayment("rejected", "verified")).toBe(false);
  });
});

describe("fulfillment state machine", () => {
  const codUnverified = {
    paymentMethod: "cod",
    paymentStatus: "unpaid",
  } as const;
  const instapayUnverified = {
    paymentMethod: "instapay",
    paymentStatus: "proof_submitted",
  } as const;
  const instapayVerified = {
    paymentMethod: "instapay",
    paymentStatus: "verified",
  } as const;

  it("walks the happy path new → confirmed → packed → shipped → delivered", () => {
    expect(canTransitionFulfillment("new", "confirmed", codUnverified)).toBe(
      true,
    );
    expect(canTransitionFulfillment("confirmed", "packed", codUnverified)).toBe(
      true,
    );
    expect(canTransitionFulfillment("packed", "shipped", codUnverified)).toBe(
      true,
    );
    expect(
      canTransitionFulfillment("shipped", "delivered", codUnverified),
    ).toBe(true);
  });

  it("BLOCKS confirming an InstaPay order before payment verification (BRIEF §7.4)", () => {
    expect(
      canTransitionFulfillment("new", "confirmed", instapayUnverified),
    ).toBe(false);
    expect(canTransitionFulfillment("new", "confirmed", instapayVerified)).toBe(
      true,
    );
  });

  it("allows COD to confirm without verification", () => {
    expect(canTransitionFulfillment("new", "confirmed", codUnverified)).toBe(
      true,
    );
  });

  it("blocks illegal jumps and terminal-state exits", () => {
    expect(canTransitionFulfillment("new", "shipped", codUnverified)).toBe(
      false,
    );
    expect(canTransitionFulfillment("new", "delivered", codUnverified)).toBe(
      false,
    );
    expect(
      canTransitionFulfillment("delivered", "cancelled", codUnverified),
    ).toBe(false);
    expect(
      canTransitionFulfillment("cancelled", "confirmed", codUnverified),
    ).toBe(false);
    expect(canTransitionFulfillment("returned", "shipped", codUnverified)).toBe(
      false,
    );
  });

  it("allows cancellation only before shipping", () => {
    expect(canTransitionFulfillment("new", "cancelled", codUnverified)).toBe(
      true,
    );
    expect(canTransitionFulfillment("packed", "cancelled", codUnverified)).toBe(
      true,
    );
    expect(
      canTransitionFulfillment("shipped", "cancelled", codUnverified),
    ).toBe(false);
  });

  it("returns only legal next states, guard included", () => {
    expect(nextFulfillmentStates("new", instapayUnverified)).toEqual([
      "cancelled",
    ]);
    expect(nextFulfillmentStates("new", instapayVerified)).toEqual([
      "confirmed",
      "cancelled",
    ]);
  });
});

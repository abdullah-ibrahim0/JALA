/**
 * Order status state machines — the single source for both storefront and admin
 * (BRIEF §6.1, §14.3). Any transition not listed here is illegal, everywhere.
 */

export const PAYMENT_STATUSES = [
  "unpaid",
  "proof_submitted",
  "verified",
  "rejected",
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const FULFILLMENT_STATUSES = [
  "new",
  "confirmed",
  "packed",
  "shipped",
  "delivered",
  "cancelled",
  "returned",
] as const;
export type FulfillmentStatus = (typeof FULFILLMENT_STATUSES)[number];

export const PAYMENT_METHODS = ["cod", "instapay"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

const paymentTransitions: Record<PaymentStatus, readonly PaymentStatus[]> = {
  unpaid: ["proof_submitted"],
  proof_submitted: ["verified", "rejected"],
  // A rejected proof can be re-submitted; verification is terminal.
  rejected: ["proof_submitted"],
  verified: [],
};

const fulfillmentTransitions: Record<
  FulfillmentStatus,
  readonly FulfillmentStatus[]
> = {
  new: ["confirmed", "cancelled"],
  confirmed: ["packed", "cancelled"],
  packed: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: ["returned"],
  cancelled: [],
  returned: [],
};

export function canTransitionPayment(
  from: PaymentStatus,
  to: PaymentStatus,
): boolean {
  return paymentTransitions[from].includes(to);
}

export function canTransitionFulfillment(
  from: FulfillmentStatus,
  to: FulfillmentStatus,
  context: { paymentMethod: PaymentMethod; paymentStatus: PaymentStatus },
): boolean {
  if (!fulfillmentTransitions[from].includes(to)) return false;
  // Nothing ships until payment is verified — unless it's cash on delivery
  // (BRIEF §7.4: the admin's explicit verification is the control).
  if (
    to === "confirmed" &&
    context.paymentMethod === "instapay" &&
    context.paymentStatus !== "verified"
  ) {
    return false;
  }
  return true;
}

export function nextFulfillmentStates(
  from: FulfillmentStatus,
  context: { paymentMethod: PaymentMethod; paymentStatus: PaymentStatus },
): FulfillmentStatus[] {
  return fulfillmentTransitions[from].filter((to) =>
    canTransitionFulfillment(from, to, context),
  );
}

import type { Promotion } from "@/shared/lib/pricing";
import type { AdminPromotionInput } from "./api/site-admin";

/** Draft offer → the storefront pricing shape (client-safe: no server imports). */
export function toPricingPromotion(p: AdminPromotionInput): Promotion {
  return {
    id: p.id ?? "draft",
    type: p.type,
    value: p.value,
    scope: p.scope,
    targetId: p.targetId,
    startsAt: p.startsAt,
    endsAt: p.endsAt,
    active: p.active,
  };
}

"use client";

import { ArrowRight } from "@phosphor-icons/react";
import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  nextFulfillmentStates,
  type FulfillmentStatus,
  type PaymentMethod,
  type PaymentStatus,
} from "@/shared/lib/order-status";
import { transitionFulfillmentAction } from "../actions";
import { fulfillmentLabelKey } from "./status-badge";

/**
 * One-tap status transitions (BRIEF §11.2). Only the moves the shared state machine
 * allows are rendered; cancellation is visually separated as a destructive action.
 */
export function StatusActions({
  orderId,
  fulfillmentStatus,
  paymentMethod,
  paymentStatus,
  compact = false,
}: {
  orderId: string;
  fulfillmentStatus: FulfillmentStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  compact?: boolean;
}) {
  const t = useTranslations("admin.orders");
  const tOrder = useTranslations("order");
  const [pending, startTransition] = useTransition();
  const next = nextFulfillmentStates(fulfillmentStatus, {
    paymentMethod,
    paymentStatus,
  });
  const forward = next.filter((s) => s !== "cancelled");
  const canCancel = next.includes("cancelled");

  function move(to: FulfillmentStatus) {
    startTransition(async () => {
      const result = await transitionFulfillmentAction(orderId, to);
      if (result.ok) {
        toast.success(t("moved", { status: tOrder(fulfillmentLabelKey(to)) }));
      } else {
        toast.error(t("moveFailed"));
      }
    });
  }

  if (next.length === 0) return null;

  return (
    <div
      className={compact ? "flex flex-wrap gap-1.5" : "flex flex-wrap gap-2"}
    >
      {forward.map((to) => (
        <Button
          key={to}
          type="button"
          size={compact ? "sm" : "default"}
          disabled={pending}
          onClick={() => move(to)}
          className="gap-1.5"
        >
          {tOrder(fulfillmentLabelKey(to))}
          <ArrowRight size={14} className="rtl:rotate-180" aria-hidden="true" />
        </Button>
      ))}
      {canCancel && !compact && (
        <Button
          type="button"
          variant="destructive"
          disabled={pending}
          onClick={() => {
            if (window.confirm(t("confirmCancel"))) move("cancelled");
          }}
        >
          {tOrder("statusCancelled")}
        </Button>
      )}
    </div>
  );
}

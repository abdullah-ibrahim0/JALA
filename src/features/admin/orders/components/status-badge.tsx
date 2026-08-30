import { useTranslations } from "next-intl";
import type {
  FulfillmentStatus,
  PaymentMethod,
  PaymentStatus,
} from "@/shared/lib/order-status";
import { cn } from "@/lib/utils";

const FULFILLMENT_KEY: Record<FulfillmentStatus, string> = {
  new: "statusNew",
  confirmed: "statusConfirmed",
  packed: "statusPacked",
  shipped: "statusShipped",
  delivered: "statusDelivered",
  cancelled: "statusCancelled",
  returned: "statusReturned",
};

const FULFILLMENT_TONE: Record<FulfillmentStatus, string> = {
  new: "bg-secondary text-foreground",
  confirmed: "bg-magenta/10 text-magenta",
  packed: "bg-warning/10 text-warning",
  shipped: "bg-plum/10 text-plum",
  delivered: "bg-success/10 text-success",
  cancelled: "bg-muted text-muted-foreground",
  returned: "bg-destructive/10 text-destructive",
};

const PAYMENT_KEY: Record<PaymentStatus, string> = {
  unpaid: "awaitingPayment",
  proof_submitted: "proofSubmitted",
  verified: "paymentVerified",
  rejected: "paymentRejected",
};

const PAYMENT_TONE: Record<PaymentStatus, string> = {
  unpaid: "bg-muted text-muted-foreground",
  proof_submitted: "bg-warning/10 text-warning",
  verified: "bg-success/10 text-success",
  rejected: "bg-destructive/10 text-destructive",
};

/** Status is never color alone — every badge carries its label (skill: color-not-only). */
export function FulfillmentBadge({ status }: { status: FulfillmentStatus }) {
  const t = useTranslations("order");
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap",
        FULFILLMENT_TONE[status],
      )}
    >
      {t(FULFILLMENT_KEY[status])}
    </span>
  );
}

export function PaymentBadge({
  status,
  method,
}: {
  status: PaymentStatus;
  method: PaymentMethod;
}) {
  const t = useTranslations("order");
  const tAdmin = useTranslations("admin.orders");
  if (method === "cod") {
    return (
      <span className="inline-flex rounded-full bg-muted px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-foreground">
        {tAdmin("cod")}
      </span>
    );
  }
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap",
        PAYMENT_TONE[status],
      )}
    >
      {t(PAYMENT_KEY[status])}
    </span>
  );
}

export function fulfillmentLabelKey(status: FulfillmentStatus): string {
  return FULFILLMENT_KEY[status];
}

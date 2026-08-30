"use client";

import { CheckCircle, WarningCircle, XCircle } from "@phosphor-icons/react";
import { useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Locale } from "@/i18n/routing";
import { formatDate, formatPrice } from "@/shared/lib/format";
import type { PaymentStatus } from "@/shared/lib/order-status";
import { rejectPaymentAction, verifyPaymentAction } from "../actions";
import type { OrderDetail } from "../api/orders";

/**
 * Payment verification (BRIEF §7.4, §11.2): screenshot, expected amount and order
 * reference SIDE BY SIDE so a mismatch is obvious in one look. Verify is one tap;
 * reject requires a note. The panel says plainly that this is a manual check.
 */
export function VerificationPanel({
  order,
}: {
  order: Pick<
    OrderDetail,
    | "id"
    | "orderNumber"
    | "totalEgp"
    | "paymentStatus"
    | "proofs"
    | "rejectedFromSamePhone"
  >;
}) {
  const t = useTranslations("admin.orders");
  const tOrder = useTranslations("order");
  const tCommon = useTranslations("admin.common");
  const locale = useLocale() as Locale;
  const [pending, startTransition] = useTransition();
  const [rejectOpen, setRejectOpen] = useState(false);
  const [note, setNote] = useState("");

  const latest = order.proofs[0] ?? null;
  const reviewable: PaymentStatus = order.paymentStatus;
  const canReview = reviewable === "proof_submitted" && latest !== null;

  function verify() {
    if (!latest) return;
    startTransition(async () => {
      const result = await verifyPaymentAction(order.id, latest.id);
      if (result.ok) toast.success(t("verified"));
      else toast.error(t("moveFailed"));
    });
  }

  function reject() {
    if (!latest) return;
    if (note.trim().length < 3) {
      toast.error(t("noteRequired"));
      return;
    }
    startTransition(async () => {
      const result = await rejectPaymentAction({
        orderId: order.id,
        proofId: latest.id,
        note: note.trim(),
      });
      if (result.ok) {
        toast.success(t("rejected"));
        setRejectOpen(false);
        setNote("");
      } else {
        toast.error(t("moveFailed"));
      }
    });
  }

  return (
    <section className="rounded-2xl bg-card p-4 shadow-sm">
      <h2 className="font-semibold">{t("verification")}</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {t("verificationHint")}
      </p>

      {order.rejectedFromSamePhone > 0 && (
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive">
          <WarningCircle
            size={18}
            className="mt-0.5 shrink-0"
            aria-hidden="true"
          />
          {t("repeatFlag", { count: order.rejectedFromSamePhone })}
        </p>
      )}

      <div className="mt-4 grid gap-4 md:grid-cols-[1fr_1fr]">
        {/* Screenshot */}
        <div className="rounded-xl bg-muted p-2">
          {latest?.signedUrl ? (
            <a
              href={latest.signedUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL from a private bucket; next/image can't optimize it */}
              <img
                src={latest.signedUrl}
                alt={t("verification")}
                className="max-h-[520px] w-full rounded-lg object-contain"
              />
            </a>
          ) : (
            <p className="py-16 text-center text-sm text-muted-foreground">
              {t("noProofYet")}
            </p>
          )}
        </div>

        {/* Expected values, large */}
        <div className="flex flex-col gap-3">
          <div className="rounded-xl border border-border p-4">
            <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              {t("expectedAmount")}
            </p>
            <p className="price mt-1 text-3xl font-bold">
              {formatPrice(order.totalEgp)}
            </p>
          </div>
          <div className="rounded-xl border border-border p-4">
            <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              {t("orderReference")}
            </p>
            <p className="price mt-1 text-2xl font-bold">{order.orderNumber}</p>
          </div>
          <div className="rounded-xl border border-border p-4">
            <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              {t("senderReference")}
            </p>
            <p className="price mt-1 text-lg font-semibold">
              {latest?.senderReference ?? "—"}
            </p>
            {latest && (
              <p className="mt-1 text-xs text-muted-foreground">
                {t("proofSubmitted", {
                  date: formatDate(latest.submittedAt, locale),
                })}
                {latest.reviewedAt &&
                  ` · ${t("reviewed", { date: formatDate(latest.reviewedAt, locale) })}`}
              </p>
            )}
          </div>

          <p className="text-sm font-medium">
            {tOrder(
              (
                {
                  unpaid: "awaitingPayment",
                  proof_submitted: "proofSubmitted",
                  verified: "paymentVerified",
                  rejected: "paymentRejected",
                } as const
              )[order.paymentStatus],
            )}
          </p>

          {canReview && (
            <div className="mt-auto flex flex-col gap-2 sm:flex-row">
              <Button
                type="button"
                size="lg"
                disabled={pending}
                onClick={verify}
                className="flex-1 gap-2"
              >
                <CheckCircle size={18} weight="fill" aria-hidden="true" />
                {t("verify")}
              </Button>
              <Button
                type="button"
                size="lg"
                variant="destructive"
                disabled={pending}
                onClick={() => setRejectOpen(true)}
                className="gap-2"
              >
                <XCircle size={18} weight="fill" aria-hidden="true" />
                {t("reject")}
              </Button>
            </div>
          )}
          {latest?.reviewNote && (
            <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {latest.reviewNote}
            </p>
          )}
        </div>
      </div>

      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("rejectTitle")}</DialogTitle>
            <DialogDescription>{t("rejectHint")}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="reject-note">{t("rejectNote")}</Label>
            <Textarea
              id="reject-note"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              required
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setRejectOpen(false)}
            >
              {tCommon("cancel")}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={pending}
              onClick={reject}
            >
              {t("rejectConfirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

"use client";

import { Check, Copy, UploadSimple, WhatsappLogo } from "@phosphor-icons/react";
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatPrice } from "@/shared/lib/format";
import { whatsappLink } from "@/shared/lib/phone";
import {
  prepareProofImage,
  submitPaymentProof,
  uploadPaymentProof,
} from "../api/orders";

/**
 * InstaPay manual-verification UX (BRIEF §7.3): destination + exact amount with
 * one-tap copy, HEIC-tolerant compressed upload with REAL progress, WhatsApp
 * fallback, and a guilt-free "later" path (the order link keeps working).
 */
export function PaymentPanel({
  accessToken,
  orderNumber,
  totalEgp,
  instapayHandle,
  walletNumbers,
  whatsappNumber,
  alreadySubmitted,
}: {
  accessToken: string;
  orderNumber: string;
  totalEgp: number;
  instapayHandle: string | null;
  walletNumbers: string[];
  whatsappNumber: string | null;
  alreadySubmitted: boolean;
}) {
  const t = useTranslations("payment");
  const fileInput = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(alreadySubmitted);
  const [failed, setFailed] = useState(false);
  const [reference] = useState(orderNumber);

  async function copyValue(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      toast.error(t("uploadFailed"));
    }
  }

  async function handleFile(file: File) {
    setFailed(false);
    setProgress(0);
    try {
      const { blob, fileName } = await prepareProofImage(file);
      const { promise } = uploadPaymentProof(
        accessToken,
        blob,
        fileName,
        setProgress,
      );
      const path = await promise;
      await submitPaymentProof(accessToken, path, reference);
      setSubmitted(true);
      toast.success(t("proofReceived"));
    } catch {
      setFailed(true);
    } finally {
      setProgress(null);
    }
  }

  if (submitted) {
    return (
      <div className="rounded-xl border border-success/40 bg-success/5 p-4 text-sm font-medium text-success">
        {t("proofReceived")}
      </div>
    );
  }

  const whatsappHref = whatsappNumber
    ? whatsappLink(
        whatsappNumber,
        `${t("orderReference")}: ${orderNumber} — ${formatPrice(totalEgp)}`,
      )
    : null;

  const copyRow = (label: string, value: string) => (
    <div className="flex items-center justify-between gap-3 rounded-lg bg-background px-3 py-2.5">
      <span className="min-w-0">
        <span className="block text-xs text-muted-foreground">{label}</span>
        <span className="price block truncate text-lg font-semibold">
          {value}
        </span>
      </span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="shrink-0 gap-1.5"
        onClick={() => copyValue(value)}
      >
        {copied === value ? (
          <Check size={15} aria-hidden="true" />
        ) : (
          <Copy size={15} aria-hidden="true" />
        )}
        {copied === value ? t("copied") : t("copy")}
      </Button>
    </div>
  );

  return (
    <section className="flex flex-col gap-3 rounded-xl bg-surface-blush p-4">
      <h2 className="font-display text-xl font-semibold">{t("title")}</h2>

      {copyRow(t("transferExactly"), formatPrice(totalEgp))}
      {instapayHandle && copyRow(t("toHandle"), instapayHandle)}
      {walletNumbers.map((number) => copyRow(t("orWallet"), number))}

      <p className="text-sm text-muted-foreground">
        {t("includeReference", { reference: orderNumber })}
      </p>

      <input
        ref={fileInput}
        type="file"
        accept="image/*,.heic,.heif"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFile(file);
          e.target.value = "";
        }}
      />

      {progress != null ? (
        <div className="flex flex-col gap-2">
          <div
            role="progressbar"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-2 overflow-hidden rounded-full bg-background"
          >
            <div
              className="h-full rounded-full bg-primary transition-[width]"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="price text-sm text-muted-foreground">
            {t("uploading", { percent: progress })}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {failed && (
            <p className="text-sm font-medium text-destructive">
              {t("uploadFailed")}
            </p>
          )}
          <Button
            type="button"
            size="lg"
            className="w-full gap-2"
            onClick={() => fileInput.current?.click()}
          >
            <UploadSimple size={18} aria-hidden="true" />
            {failed ? t("uploadRetry") : t("uploadProof")}
          </Button>
          <p className="text-xs text-muted-foreground">{t("uploadHint")}</p>
          {whatsappHref && (
            <Button
              type="button"
              variant="secondary"
              size="lg"
              asChild
              className="w-full gap-2"
            >
              <a href={whatsappHref} target="_blank" rel="noopener noreferrer">
                <WhatsappLogo size={18} aria-hidden="true" />
                {t("whatsappInstead")}
              </a>
            </Button>
          )}
          <p className="text-sm text-muted-foreground">{t("laterHint")}</p>
        </div>
      )}
    </section>
  );
}

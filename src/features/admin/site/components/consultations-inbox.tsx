"use client";

import { Phone, WhatsappLogo } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/routing";
import { formatDate } from "@/shared/lib/format";
import { whatsappLink } from "@/shared/lib/phone";
import { setConsultationStatusAction } from "../actions";
import type { ConsultationRow, ConsultationStatus } from "../api/site-admin";

const STATUS_KEY = {
  new: "statusNew",
  contacted: "statusContacted",
  closed: "statusClosed",
} as const;

/** Consultation inbox (BRIEF §11.2): one tap to WhatsApp/call, one tap to mark handled. */
export function ConsultationsInbox({
  requests,
}: {
  requests: ConsultationRow[];
}) {
  const t = useTranslations("admin.consultations");
  const tCommon = useTranslations("admin.common");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function setStatus(id: string, status: ConsultationStatus) {
    startTransition(async () => {
      const r = await setConsultationStatusAction(id, status);
      if (r.ok) {
        toast.success(t("updated"));
        router.refresh();
      } else toast.error(tCommon("error"));
    });
  }

  if (requests.length === 0) {
    return (
      <p className="rounded-2xl bg-card p-10 text-center text-sm text-muted-foreground shadow-sm">
        {t("empty")}
      </p>
    );
  }

  return (
    <ul className="flex flex-col gap-2">
      {requests.map((r) => (
        <li
          key={r.id}
          className={`flex flex-col gap-3 rounded-2xl bg-card p-4 shadow-sm md:flex-row md:items-start ${r.status === "closed" ? "opacity-70" : ""}`}
        >
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-semibold">{r.name}</p>
              <Badge
                variant={r.status === "new" ? "default" : "outline"}
                className={r.status === "new" ? "bg-magenta" : undefined}
              >
                {t(STATUS_KEY[r.status])}
              </Badge>
              <span className="text-xs text-muted-foreground">
                {formatDate(r.createdAt, locale)}
              </span>
            </div>
            <p
              className="price mt-0.5 text-sm text-muted-foreground"
              data-ltr-run
            >
              {r.phone}
              {" · "}
              {r.preferredContact === "whatsapp" ? t("whatsapp") : t("call")}
            </p>
            <p className="mt-2 text-sm whitespace-pre-line">{r.concern}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" variant="secondary" className="gap-1.5">
              <a href={whatsappLink(r.phone)} target="_blank" rel="noreferrer">
                <WhatsappLogo size={16} aria-hidden="true" />
                {t("openWhatsApp")}
              </a>
            </Button>
            <Button asChild size="sm" variant="secondary" className="gap-1.5">
              <a href={`tel:${r.phone}`}>
                <Phone size={16} aria-hidden="true" />
                {t("callNow")}
              </a>
            </Button>
            {r.status === "new" && (
              <Button
                size="sm"
                disabled={pending}
                onClick={() => setStatus(r.id, "contacted")}
              >
                {t("markContacted")}
              </Button>
            )}
            {r.status !== "closed" && (
              <Button
                size="sm"
                variant="ghost"
                disabled={pending}
                onClick={() => setStatus(r.id, "closed")}
              >
                {t("markClosed")}
              </Button>
            )}
            {r.status === "closed" && (
              <Button
                size="sm"
                variant="ghost"
                disabled={pending}
                onClick={() => setStatus(r.id, "new")}
              >
                {t("reopen")}
              </Button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

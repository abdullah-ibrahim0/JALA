"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Locale } from "@/i18n/routing";
import { formatDate, formatPrice } from "@/shared/lib/format";
import { pickLocalized } from "@/shared/lib/localized";
import {
  FULFILLMENT_STATUSES,
  type FulfillmentStatus,
} from "@/shared/lib/order-status";
import { bulkTransitionAction } from "../actions";
import type { OrderListItem } from "../api/orders";
import {
  FulfillmentBadge,
  PaymentBadge,
  fulfillmentLabelKey,
} from "./status-badge";

/** Filterable, paginated list with bulk status moves (BRIEF §11.2). Cards on phones. */
export function OrdersTable({ orders }: { orders: OrderListItem[] }) {
  const t = useTranslations("admin.orders");
  const tOrder = useTranslations("order");
  const locale = useLocale() as Locale;
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [target, setTarget] = useState<FulfillmentStatus>("confirmed");
  const [pending, startTransition] = useTransition();

  const allSelected = orders.length > 0 && selected.size === orders.length;
  const toggleAll = () =>
    setSelected(allSelected ? new Set() : new Set(orders.map((o) => o.id)));
  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  function applyBulk() {
    startTransition(async () => {
      const { done, skipped } = await bulkTransitionAction(
        [...selected],
        target,
      );
      toast(t("bulkDone", { done, skipped }));
      setSelected(new Set());
    });
  }

  if (orders.length === 0) {
    return (
      <div className="rounded-2xl bg-card px-6 py-14 text-center shadow-sm">
        <p className="font-semibold">{t("empty")}</p>
        <p className="mt-1 text-sm text-muted-foreground">{t("emptyHint")}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {selected.size > 0 && (
        <div className="sticky top-16 z-20 flex flex-wrap items-center gap-2 rounded-xl bg-plum px-3 py-2 text-card shadow-md">
          <span className="text-sm font-semibold">
            {t("selected", { count: selected.size })}
          </span>
          <span className="text-sm opacity-80">{t("bulkMove")}</span>
          <Select
            value={target}
            onValueChange={(v) => setTarget(v as FulfillmentStatus)}
          >
            <SelectTrigger className="h-9 w-44 rounded-full bg-card text-foreground">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {FULFILLMENT_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {tOrder(fulfillmentLabelKey(s))}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={pending}
            onClick={applyBulk}
          >
            {t("apply")}
          </Button>
        </div>
      )}

      {/* Desktop table */}
      <div className="hidden overflow-x-auto rounded-2xl bg-card shadow-sm md:block">
        <table className="w-full text-sm">
          <thead className="text-start text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            <tr className="border-b border-border">
              <th className="p-3">
                <Checkbox
                  checked={allSelected}
                  onCheckedChange={toggleAll}
                  aria-label={t("selected", { count: orders.length })}
                />
              </th>
              <th className="p-3 text-start">{t("colOrder")}</th>
              <th className="p-3 text-start">{t("colCustomer")}</th>
              <th className="p-3 text-start">{t("colItems")}</th>
              <th className="p-3 text-start">{t("colTotal")}</th>
              <th className="p-3 text-start">{t("colPayment")}</th>
              <th className="p-3 text-start">{t("colStatus")}</th>
              <th className="p-3 text-start">{t("colDate")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {orders.map((o) => (
              <tr key={o.id} className="hover:bg-accent/40">
                <td className="p-3">
                  <Checkbox
                    checked={selected.has(o.id)}
                    onCheckedChange={() => toggle(o.id)}
                    aria-label={o.orderNumber}
                  />
                </td>
                <td className="p-3">
                  <Link
                    href={`/admin/orders/${o.id}`}
                    className="price font-semibold text-magenta hover:underline"
                  >
                    {o.orderNumber}
                  </Link>
                </td>
                <td className="p-3">
                  <p className="font-medium">{o.customerName}</p>
                  <p className="text-xs text-muted-foreground" data-ltr-run>
                    {o.phone}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {pickLocalized(locale, o.governorateEn, o.governorateAr)}
                  </p>
                </td>
                <td className="price p-3">{o.itemCount}</td>
                <td className="price p-3 font-semibold">
                  {formatPrice(o.totalEgp)}
                </td>
                <td className="p-3">
                  <PaymentBadge
                    status={o.paymentStatus}
                    method={o.paymentMethod}
                  />
                </td>
                <td className="p-3">
                  <FulfillmentBadge status={o.fulfillmentStatus} />
                </td>
                <td className="p-3 text-xs text-muted-foreground">
                  {formatDate(o.createdAt, locale)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Phone cards */}
      <ul className="flex flex-col gap-2 md:hidden">
        {orders.map((o) => (
          <li
            key={o.id}
            className="flex gap-3 rounded-2xl bg-card p-3 shadow-sm"
          >
            <Checkbox
              checked={selected.has(o.id)}
              onCheckedChange={() => toggle(o.id)}
              aria-label={o.orderNumber}
              className="mt-1"
            />
            <Link href={`/admin/orders/${o.id}`} className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="price font-semibold text-magenta">
                  {o.orderNumber}
                </span>
                <span className="price font-semibold">
                  {formatPrice(o.totalEgp)}
                </span>
              </div>
              <p className="mt-0.5 truncate text-sm">{o.customerName}</p>
              <p className="text-xs text-muted-foreground">
                {formatDate(o.createdAt, locale)}
                {" · "}
                {pickLocalized(locale, o.governorateEn, o.governorateAr)}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <PaymentBadge
                  status={o.paymentStatus}
                  method={o.paymentMethod}
                />
                <FulfillmentBadge status={o.fulfillmentStatus} />
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

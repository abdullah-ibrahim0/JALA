import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { formatPrice } from "@/shared/lib/format";
import { pickLocalized } from "@/shared/lib/localized";
import type { FulfillmentStatus } from "@/shared/lib/order-status";
import type { OrderListItem } from "../api/orders";
import { PaymentBadge, fulfillmentLabelKey } from "./status-badge";
import { StatusActions } from "./status-actions";

const COLUMNS: FulfillmentStatus[] = ["new", "confirmed", "packed", "shipped"];

/**
 * Board view of the open pipeline (BRIEF §11.2). Cards move with one tap — buttons,
 * not drag-only (skill: dragging alternative). Horizontal scroll on phones.
 */
export async function OrderBoard({ orders }: { orders: OrderListItem[] }) {
  const tOrder = await getTranslations("order");
  const locale = (await getLocale()) as Locale;

  return (
    <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-3 lg:mx-0 lg:grid lg:grid-cols-4 lg:overflow-visible lg:px-0">
      {COLUMNS.map((status) => {
        const column = orders.filter((o) => o.fulfillmentStatus === status);
        return (
          <section
            key={status}
            className="w-[82vw] shrink-0 snap-start rounded-2xl bg-surface-blush p-3 lg:w-auto"
            aria-label={tOrder(fulfillmentLabelKey(status))}
          >
            <header className="mb-2 flex items-center justify-between">
              <h2 className="text-sm font-bold">
                {tOrder(fulfillmentLabelKey(status))}
              </h2>
              <span className="price rounded-full bg-card px-2 py-0.5 text-xs font-semibold">
                {column.length}
              </span>
            </header>
            <ul className="flex flex-col gap-2">
              {column.map((o) => (
                <li key={o.id} className="rounded-xl bg-card p-3 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={`/admin/orders/${o.id}`}
                      className="price text-sm font-semibold text-magenta hover:underline"
                    >
                      {o.orderNumber}
                    </Link>
                    <span className="price text-sm font-semibold">
                      {formatPrice(o.totalEgp)}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-sm">{o.customerName}</p>
                  <p className="text-xs text-muted-foreground">
                    {pickLocalized(locale, o.governorateEn, o.governorateAr)}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <PaymentBadge
                      status={o.paymentStatus}
                      method={o.paymentMethod}
                    />
                  </div>
                  <div className="mt-2">
                    <StatusActions
                      orderId={o.id}
                      fulfillmentStatus={o.fulfillmentStatus}
                      paymentMethod={o.paymentMethod}
                      paymentStatus={o.paymentStatus}
                      compact
                    />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

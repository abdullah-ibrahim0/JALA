import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import {
  ArrowLeft,
  Phone,
  Printer,
  WhatsappLogo,
} from "@phosphor-icons/react/dist/ssr";
import { getOrderDetail } from "@/features/admin/orders/api/orders";
import {
  FulfillmentBadge,
  PaymentBadge,
  fulfillmentLabelKey,
} from "@/features/admin/orders/components/status-badge";
import { StatusActions } from "@/features/admin/orders/components/status-actions";
import { VerificationPanel } from "@/features/admin/orders/components/verification-panel";
import type { Locale } from "@/i18n/routing";
import { formatDate, formatPhone, formatPrice } from "@/shared/lib/format";
import { pickLocalized } from "@/shared/lib/localized";
import type { FulfillmentStatus } from "@/shared/lib/order-status";
import { whatsappLink } from "@/shared/lib/phone";

const STATUS_KEYS: Record<string, string> = {
  new: "statusNew",
  confirmed: "statusConfirmed",
  packed: "statusPacked",
  shipped: "statusShipped",
  delivered: "statusDelivered",
  cancelled: "statusCancelled",
  returned: "statusReturned",
  unpaid: "awaitingPayment",
  proof_submitted: "proofSubmitted",
  verified: "paymentVerified",
  rejected: "paymentRejected",
};

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const order = await getOrderDetail(id);
  if (!order) notFound();

  const t = await getTranslations("admin.orders");
  const tOrder = await getTranslations("order");
  const tCommon = await getTranslations("admin.common");
  const locale = (await getLocale()) as Locale;
  const label = (s: string | null) =>
    s && STATUS_KEYS[s] ? tOrder(STATUS_KEYS[s]) : (s ?? "—");

  const whatsappHref = whatsappLink(
    order.phone,
    t("whatsappTemplate", {
      name: order.customerName,
      number: order.orderNumber,
      status: tOrder(
        fulfillmentLabelKey(order.fulfillmentStatus as FulfillmentStatus),
      ),
    }),
  );

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4">
      <Link
        href="/admin/orders"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft size={16} className="rtl:rotate-180" aria-hidden="true" />
        {tCommon("back")}
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="price text-2xl font-bold">
            {t("detailTitle", { number: order.orderNumber })}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {formatDate(order.createdAt, locale)}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <PaymentBadge
              status={order.paymentStatus}
              method={order.paymentMethod}
            />
            <FulfillmentBadge status={order.fulfillmentStatus} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 items-center gap-2 rounded-full bg-success px-4 text-sm font-semibold text-card"
          >
            <WhatsappLogo size={18} weight="fill" aria-hidden="true" />
            {t("whatsapp")}
          </a>
          <a
            href={`tel:${order.phone}`}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-semibold"
          >
            <Phone size={18} aria-hidden="true" />
            {t("call")}
          </a>
          <Link
            href={`/admin/orders/${order.id}/pack-slip`}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-semibold"
          >
            <Printer size={18} aria-hidden="true" />
            {t("packSlip")}
          </Link>
        </div>
      </div>

      {/* Status transitions — one tap, from the shared machine */}
      <section className="rounded-2xl bg-card p-4 shadow-sm">
        <h2 className="mb-3 text-sm font-semibold text-muted-foreground">
          {t("moveTo")}
        </h2>
        <StatusActions
          orderId={order.id}
          fulfillmentStatus={order.fulfillmentStatus}
          paymentMethod={order.paymentMethod}
          paymentStatus={order.paymentStatus}
        />
      </section>

      {order.paymentMethod === "instapay" && (
        <VerificationPanel order={order} />
      )}

      <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <section className="rounded-2xl bg-card p-4 shadow-sm">
          <h2 className="mb-3 font-semibold">{t("items")}</h2>
          <ul className="divide-y divide-border">
            {order.items.map((i) => (
              <li
                key={i.id}
                className="flex items-center justify-between gap-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium">
                    {pickLocalized(locale, i.productNameEn, i.productNameAr)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {i.brandName}
                    {" · "}
                    {pickLocalized(locale, i.variantLabelEn, i.variantLabelAr)}
                    {" × "}
                    <span className="price">{i.quantity}</span>
                  </p>
                </div>
                <span className="price text-sm font-semibold">
                  {formatPrice(i.lineTotalEgp)}
                </span>
              </li>
            ))}
          </ul>
          <dl className="mt-3 flex flex-col gap-1 border-t border-border pt-3 text-sm">
            <Row label={t("subtotal")} value={formatPrice(order.subtotalEgp)} />
            {order.discountEgp > 0 && (
              <Row
                label={t("discount")}
                value={`−${formatPrice(order.discountEgp)}`}
              />
            )}
            <Row
              label={t("shipping")}
              value={formatPrice(order.shippingFeeEgp)}
            />
            {order.codFeeEgp > 0 && (
              <Row label={t("codFee")} value={formatPrice(order.codFeeEgp)} />
            )}
            <div className="mt-1 flex justify-between border-t border-border pt-2 text-base font-bold">
              <dt>{t("total")}</dt>
              <dd className="price">{formatPrice(order.totalEgp)}</dd>
            </div>
          </dl>
        </section>

        <div className="flex flex-col gap-4">
          <section className="rounded-2xl bg-card p-4 shadow-sm">
            <h2 className="mb-3 font-semibold">{t("customer")}</h2>
            <p className="font-medium">{order.customerName}</p>
            <p className="text-sm text-muted-foreground" data-ltr-run>
              {formatPhone(order.phone)}
            </p>
            <h3 className="mt-4 mb-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              {t("delivery")}
            </h3>
            <p className="text-sm">
              {pickLocalized(locale, order.governorateEn, order.governorateAr)}
              {order.area ? ` · ${order.area}` : ""}
            </p>
            <p className="mt-1 text-sm whitespace-pre-line">{order.address}</p>
            <h3 className="mt-4 mb-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              {t("note")}
            </h3>
            <p className="text-sm text-muted-foreground">
              {order.note ?? t("noNote")}
            </p>
          </section>

          <section className="rounded-2xl bg-card p-4 shadow-sm">
            <h2 className="mb-3 font-semibold">{t("audit")}</h2>
            {order.events.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("auditEmpty")}</p>
            ) : (
              <ol className="flex flex-col gap-2 text-sm">
                {order.events.map((e) => (
                  <li
                    key={e.id}
                    className="flex items-start justify-between gap-3"
                  >
                    <span>
                      {e.event === "created" && t("eventCreated")}
                      {e.event === "payment_status" &&
                        t("eventPayment", {
                          from: label(e.fromStatus),
                          to: label(e.toStatus),
                        })}
                      {e.event === "fulfillment_status" &&
                        t("eventFulfillment", {
                          from: label(e.fromStatus),
                          to: label(e.toStatus),
                        })}
                      {e.event === "payment_rejected_note" &&
                        `${t("eventNote")}: ${e.note ?? ""}`}
                    </span>
                    <time className="shrink-0 text-xs text-muted-foreground">
                      {formatDate(e.createdAt, locale)}
                    </time>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-muted-foreground">
      <dt>{label}</dt>
      <dd className="price">{value}</dd>
    </div>
  );
}

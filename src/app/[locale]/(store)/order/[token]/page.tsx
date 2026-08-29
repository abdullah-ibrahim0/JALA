import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getOrderByToken } from "@/features/checkout/api/order-server";
import { PaymentPanel } from "@/features/checkout/components/payment-panel";
import { loadSettings } from "@/features/catalog/api/load-settings";
import { publicImageUrlClient } from "@/features/catalog/api/images";
import type { Locale } from "@/i18n/routing";
import { formatDate, formatPrice } from "@/shared/lib/format";
import { pickLocalized } from "@/shared/lib/localized";
import { whatsappLink } from "@/shared/lib/phone";
import { ProductImage } from "@/shared/ui/storefront/product-image";

const FULFILLMENT_LABEL_KEY = {
  new: "statusNew",
  confirmed: "statusConfirmed",
  packed: "statusPacked",
  shipped: "statusShipped",
  delivered: "statusDelivered",
  cancelled: "statusCancelled",
  returned: "statusReturned",
} as const;

const PAYMENT_LABEL_KEY = {
  unpaid: "awaitingPayment",
  proof_submitted: "proofSubmitted",
  verified: "paymentVerified",
  rejected: "paymentRejected",
} as const;

/** Guest order page (BRIEF §8.1): status + late proof upload, no account needed. */
export default async function OrderPage({
  params,
}: {
  params: Promise<{ locale: string; token: string }>;
}) {
  const { locale, token } = await params;
  setRequestLocale(locale);

  const order = await getOrderByToken(token).catch(() => null);
  if (!order) notFound();

  const t = await getTranslations("order");
  const tCart = await getTranslations("cart");
  const tCheckout = await getTranslations("checkout");
  const settings = await loadSettings();
  const loc = locale as Locale;

  const contactHref = settings.whatsappNumber
    ? whatsappLink(
        settings.whatsappNumber,
        `${t("orderNumber", { number: order.order_number })}`,
      )
    : null;

  const showPaymentPanel =
    order.payment_method === "instapay" &&
    (order.payment_status === "unpaid" || order.payment_status === "rejected");

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6 px-4 py-8">
      <div>
        <h1 className="font-display text-3xl font-semibold">
          {t("orderNumber", { number: order.order_number })}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("placedOn", { date: formatDate(order.created_at, loc) })}
        </p>
      </div>

      {/* Status */}
      <div className="flex flex-col gap-2 rounded-xl border border-border p-4">
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">{t("status")}</span>
          <span className="font-semibold">
            {t(FULFILLMENT_LABEL_KEY[order.fulfillment_status])}
          </span>
        </div>
        {order.payment_method === "instapay" && (
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">
              {t(PAYMENT_LABEL_KEY[order.payment_status])}
            </span>
          </div>
        )}
      </div>

      {showPaymentPanel && (
        <PaymentPanel
          accessToken={token}
          orderNumber={order.order_number}
          totalEgp={order.total_egp}
          instapayHandle={settings.instapayHandle}
          walletNumbers={settings.walletNumbers}
          whatsappNumber={settings.whatsappNumber}
          alreadySubmitted={
            order.has_proof && order.payment_status !== "rejected"
          }
        />
      )}

      {/* Items — snapshot names/prices from purchase time */}
      <section>
        <h2 className="mb-3 font-display text-xl font-semibold">
          {t("itemsTitle")}
        </h2>
        <ul className="divide-y divide-border rounded-xl border border-border px-4">
          {order.items.map((item, i) => (
            <li key={i} className="flex items-center gap-3 py-3">
              <div className="w-14 shrink-0">
                <ProductImage
                  src={
                    item.image_path
                      ? publicImageUrlClient("product-images", item.image_path)
                      : null
                  }
                  alt={pickLocalized(
                    loc,
                    item.product_name_en,
                    item.product_name_ar,
                  )}
                  sizes="56px"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="line-clamp-1 text-sm font-medium">
                  {pickLocalized(
                    loc,
                    item.product_name_en,
                    item.product_name_ar,
                  )}
                </p>
                <p className="text-xs text-muted-foreground">
                  {pickLocalized(
                    loc,
                    item.variant_label_en,
                    item.variant_label_ar,
                  )}
                  {" × "}
                  <span className="price">{item.quantity}</span>
                </p>
              </div>
              <span className="price text-sm font-semibold">
                {formatPrice(item.line_total_egp)}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* Totals */}
      <div className="flex flex-col gap-1.5 rounded-xl bg-surface-blush p-4 text-sm">
        <Row
          label={tCart("subtotal")}
          value={formatPrice(order.subtotal_egp)}
        />
        <Row
          label={tCheckout("shippingTo", {
            governorate: pickLocalized(
              loc,
              order.governorate_en,
              order.governorate_ar,
            ),
          })}
          value={formatPrice(order.shipping_fee_egp)}
        />
        {order.cod_fee_egp > 0 && (
          <Row
            label={tCheckout("cod")}
            value={formatPrice(order.cod_fee_egp)}
          />
        )}
        <div className="mt-1 flex justify-between border-t border-border pt-2 text-base font-semibold">
          <span>{tCart("total")}</span>
          <span className="price">{formatPrice(order.total_egp)}</span>
        </div>
      </div>

      {contactHref && (
        <a
          href={contactHref}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-xl border border-border px-4 py-3 text-center font-medium text-magenta transition-colors hover:bg-surface-blush"
        >
          {t("contactUs")}
        </a>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-muted-foreground">
      <span className="min-w-0 truncate">{label}</span>
      <span className="price">{value}</span>
    </div>
  );
}

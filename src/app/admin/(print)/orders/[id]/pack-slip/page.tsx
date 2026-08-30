import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { getStaffSession } from "@/features/admin/auth/api/session";
import { getOrderDetail } from "@/features/admin/orders/api/orders";
import type { Locale } from "@/i18n/routing";
import { formatDate, formatPhone, formatPrice } from "@/shared/lib/format";
import { pickLocalized } from "@/shared/lib/localized";
import { PrintButton } from "@/features/admin/orders/components/print-button";

/** Printable pack slip (BRIEF §11.2) — no admin chrome, A5-friendly, prints on load button. */
export default async function PackSlipPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getStaffSession();
  if (!session) redirect("/admin/login");
  const { id } = await params;
  const order = await getOrderDetail(id);
  if (!order) notFound();
  const t = await getTranslations("admin.orders");
  const tBrand = await getTranslations("common");
  const locale = (await getLocale()) as Locale;

  return (
    <main className="mx-auto max-w-2xl p-6 print:p-0">
      <div className="mb-4 flex items-center justify-between print:hidden">
        <h1 className="text-xl font-bold">{t("packSlipTitle")}</h1>
        <PrintButton label={t("print")} />
      </div>
      <article className="rounded-2xl border border-border bg-card p-6 print:rounded-none print:border-0 print:p-0">
        <header className="flex items-start justify-between border-b border-border pb-4">
          <div>
            <p className="text-2xl font-extrabold tracking-tight text-magenta">
              JALA
            </p>
            <p className="price mt-1 text-lg font-bold">{order.orderNumber}</p>
            <p className="text-sm text-muted-foreground">
              {formatDate(order.createdAt, locale)}
            </p>
          </div>
          <div className="text-end text-sm">
            <p className="font-semibold">{order.customerName}</p>
            <p data-ltr-run>{formatPhone(order.phone)}</p>
            <p>
              {pickLocalized(locale, order.governorateEn, order.governorateAr)}
              {order.area ? ` · ${order.area}` : ""}
            </p>
            <p className="max-w-xs whitespace-pre-line">{order.address}</p>
          </div>
        </header>
        <table className="mt-4 w-full text-sm">
          <thead>
            <tr className="border-b border-border text-start text-xs text-muted-foreground uppercase">
              <th className="py-2 text-start">{t("items")}</th>
              <th className="py-2 text-end">{t("colItems")}</th>
              <th className="py-2 text-end">{t("total")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {order.items.map((i) => (
              <tr key={i.id}>
                <td className="py-2">
                  <p className="font-medium">{i.productNameEn}</p>
                  <p className="text-xs text-muted-foreground">
                    {i.brandName}
                    {" · "}
                    {i.variantLabelEn}
                  </p>
                </td>
                <td className="price py-2 text-end">{i.quantity}</td>
                <td className="price py-2 text-end">
                  {formatPrice(i.lineTotalEgp)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <dl className="mt-4 flex flex-col gap-1 border-t border-border pt-3 text-sm">
          <div className="flex justify-between">
            <dt>{t("subtotal")}</dt>
            <dd className="price">{formatPrice(order.subtotalEgp)}</dd>
          </div>
          <div className="flex justify-between">
            <dt>{t("shipping")}</dt>
            <dd className="price">{formatPrice(order.shippingFeeEgp)}</dd>
          </div>
          {order.codFeeEgp > 0 && (
            <div className="flex justify-between">
              <dt>{t("codFee")}</dt>
              <dd className="price">{formatPrice(order.codFeeEgp)}</dd>
            </div>
          )}
          <div className="flex justify-between text-base font-bold">
            <dt>{t("total")}</dt>
            <dd className="price">{formatPrice(order.totalEgp)}</dd>
          </div>
        </dl>
        <p className="mt-6 text-center text-sm text-muted-foreground">
          {t("packSlipFooter")}
        </p>
      </article>
    </main>
  );
}

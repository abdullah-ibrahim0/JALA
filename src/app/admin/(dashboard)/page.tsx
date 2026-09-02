import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { getDashboardStats } from "@/features/admin/dashboard/api/stats";
import type { Locale } from "@/i18n/routing";
import { formatDate, formatPrice } from "@/shared/lib/format";

/** Dashboard landing (BRIEF §11.2): four numbers, not a wall of charts. */
export default async function AdminHomePage() {
  const t = await getTranslations("admin");
  const tOrder = await getTranslations("order");
  const locale = (await getLocale()) as Locale;
  const stats = await getDashboardStats();

  const tiles = [
    { label: t("dashboard.ordersToday"), value: String(stats.ordersToday) },
    {
      label: t("dashboard.revenueToday"),
      value: formatPrice(stats.revenueTodayEgp),
    },
    {
      label: t("dashboard.awaitingVerification"),
      value: String(stats.awaitingVerification),
      href: "/admin/orders?payment=proof_submitted",
      accent: stats.awaitingVerification > 0,
    },
    { label: t("dashboard.lowStock"), value: String(stats.lowStock.length) },
  ];

  const paymentKey = {
    unpaid: "awaitingPayment",
    proof_submitted: "proofSubmitted",
    verified: "paymentVerified",
    rejected: "paymentRejected",
  } as const;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <h1 className="text-2xl font-bold">{t("dashboard.title")}</h1>

      {/*
        Values are pinned to the bottom of each tile. On a 390px phone
        "Awaiting payment check" wraps to two lines and its neighbour doesn't, so a
        top-aligned number sat a line lower than the one beside it. The type also
        steps down on mobile: LE 125,400 at text-3xl overflows a half-width tile.
      */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((tile) => {
          const body = (
            <>
              <p className="text-xs text-muted-foreground sm:text-sm">
                {tile.label}
              </p>
              <p
                className={`price mt-2 truncate text-2xl font-bold sm:text-3xl ${tile.accent ? "text-magenta" : ""}`}
              >
                {tile.value}
              </p>
            </>
          );
          const shell =
            "flex min-w-0 flex-col justify-between rounded-2xl bg-card p-4 shadow-sm";
          return tile.href ? (
            <Link
              key={tile.label}
              href={tile.href}
              className={`${shell} transition-shadow hover:shadow-md`}
            >
              {body}
            </Link>
          ) : (
            <div key={tile.label} className={shell}>
              {body}
            </div>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="rounded-2xl bg-card p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">{t("dashboard.recentOrders")}</h2>
            <Link
              href="/admin/orders"
              className="text-sm font-semibold text-magenta"
            >
              {t("common.viewAll")}
            </Link>
          </div>
          {stats.recentOrders.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              {t("dashboard.noOrders")}
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {stats.recentOrders.map((o) => (
                <li key={o.id}>
                  <Link
                    href={`/admin/orders/${o.id}`}
                    className="flex items-center justify-between gap-3 py-2.5 hover:text-magenta"
                  >
                    <div className="min-w-0">
                      <p className="price text-sm font-semibold">
                        {o.orderNumber}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {o.customerName}
                        {" · "}
                        {formatDate(o.createdAt, locale)}
                      </p>
                    </div>
                    <div className="shrink-0 text-end">
                      <p className="price text-sm font-semibold">
                        {formatPrice(o.totalEgp)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {o.paymentMethod === "cod"
                          ? t("orders.cod")
                          : tOrder(paymentKey[o.paymentStatus])}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl bg-card p-4 shadow-sm">
          <h2 className="mb-3 font-semibold">{t("dashboard.lowStockTitle")}</h2>
          {stats.lowStock.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              {t("dashboard.noLowStock")}
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {stats.lowStock.map((v) => (
                <li
                  key={`${v.slug}-${v.variantLabelEn}`}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {v.productNameEn}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {v.variantLabelEn}
                    </p>
                  </div>
                  <span
                    className={`price shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${v.stockQty === 0 ? "bg-destructive/10 text-destructive" : "bg-warning/10 text-warning"}`}
                  >
                    {v.stockQty}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

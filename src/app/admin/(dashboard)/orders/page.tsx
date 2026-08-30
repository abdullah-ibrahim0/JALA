import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { MagnifyingGlass } from "@phosphor-icons/react/dist/ssr";
import {
  listOpenOrdersForBoard,
  listOrders,
  type OrderFilters,
} from "@/features/admin/orders/api/orders";
import { OrderBoard } from "@/features/admin/orders/components/order-board";
import { OrdersTable } from "@/features/admin/orders/components/orders-table";
import { fulfillmentLabelKey } from "@/features/admin/orders/components/status-badge";
import {
  FULFILLMENT_STATUSES,
  PAYMENT_STATUSES,
  type FulfillmentStatus,
  type PaymentStatus,
} from "@/shared/lib/order-status";
import { cn } from "@/lib/utils";

const PAYMENT_LABEL = {
  unpaid: "awaitingPayment",
  proof_submitted: "proofSubmitted",
  verified: "paymentVerified",
  rejected: "paymentRejected",
} as const;

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const t = await getTranslations("admin.orders");
  const tOrder = await getTranslations("order");
  const tCommon = await getTranslations("admin.common");

  const view = sp.view === "board" ? "board" : "list";
  const filters: OrderFilters = {
    q: typeof sp.q === "string" ? sp.q : undefined,
    payment: (typeof sp.payment === "string"
      ? sp.payment
      : "all") as OrderFilters["payment"],
    fulfillment: (typeof sp.fulfillment === "string"
      ? sp.fulfillment
      : "all") as OrderFilters["fulfillment"],
    page: typeof sp.page === "string" ? Number(sp.page) || 1 : 1,
  };

  const data = view === "board" ? null : await listOrders(filters);
  const boardOrders = view === "board" ? await listOpenOrdersForBoard() : [];

  const pageHref = (page: number) => {
    const p = new URLSearchParams();
    if (filters.q) p.set("q", filters.q);
    if (filters.payment && filters.payment !== "all")
      p.set("payment", filters.payment);
    if (filters.fulfillment && filters.fulfillment !== "all")
      p.set("fulfillment", filters.fulfillment);
    p.set("page", String(page));
    return `/admin/orders?${p.toString()}`;
  };

  const allPayment = `${t("filterPayment")}: ${t("all")}`;
  const allFulfillment = `${t("filterFulfillment")}: ${t("all")}`;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <div className="flex rounded-full bg-card p-1 shadow-sm">
          {(["list", "board"] as const).map((v) => (
            <Link
              key={v}
              href={
                v === "board" ? "/admin/orders?view=board" : "/admin/orders"
              }
              aria-current={view === v ? "page" : undefined}
              className={cn(
                "rounded-full px-4 py-1.5 text-sm font-semibold transition-colors",
                view === v
                  ? "bg-primary text-primary-foreground"
                  : "hover:bg-accent",
              )}
            >
              {t(v)}
            </Link>
          ))}
        </div>
      </div>

      {view === "list" && data && (
        <>
          <form
            className="flex flex-wrap gap-2 rounded-2xl bg-card p-3 shadow-sm"
            action="/admin/orders"
            method="get"
          >
            <label className="relative min-w-0 flex-1">
              <MagnifyingGlass
                size={16}
                aria-hidden="true"
                className="absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <input
                type="search"
                name="q"
                defaultValue={filters.q ?? ""}
                placeholder={t("searchPlaceholder")}
                aria-label={tCommon("search")}
                className="h-10 w-full rounded-full border border-input bg-background ps-9 pe-3 text-sm outline-none focus:border-magenta [&::-webkit-search-cancel-button]:appearance-none"
              />
            </label>
            <select
              name="payment"
              defaultValue={filters.payment}
              aria-label={t("filterPayment")}
              className="h-10 rounded-full border border-input bg-background px-3 text-sm"
            >
              <option value="all">{allPayment}</option>
              {PAYMENT_STATUSES.map((s: PaymentStatus) => (
                <option key={s} value={s}>
                  {tOrder(PAYMENT_LABEL[s])}
                </option>
              ))}
            </select>
            <select
              name="fulfillment"
              defaultValue={filters.fulfillment}
              aria-label={t("filterFulfillment")}
              className="h-10 rounded-full border border-input bg-background px-3 text-sm"
            >
              <option value="all">{allFulfillment}</option>
              {FULFILLMENT_STATUSES.map((s: FulfillmentStatus) => (
                <option key={s} value={s}>
                  {tOrder(fulfillmentLabelKey(s))}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="h-10 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground"
            >
              {tCommon("filters")}
            </button>
            {(filters.q ||
              filters.payment !== "all" ||
              filters.fulfillment !== "all") && (
              <Link
                href="/admin/orders"
                className="flex h-10 items-center rounded-full px-3 text-sm font-medium text-magenta"
              >
                {tCommon("clear")}
              </Link>
            )}
          </form>

          <OrdersTable orders={data.orders} />

          {data.pages > 1 && (
            <nav
              className="flex items-center justify-between text-sm"
              aria-label={tCommon("page", {
                page: data.page,
                total: data.pages,
              })}
            >
              <Link
                href={pageHref(Math.max(1, data.page - 1))}
                aria-disabled={data.page === 1}
                className={cn(
                  "rounded-full px-4 py-2 font-semibold",
                  data.page === 1
                    ? "pointer-events-none opacity-40"
                    : "hover:bg-accent",
                )}
              >
                {tCommon("previous")}
              </Link>
              <span className="price text-muted-foreground">
                {tCommon("page", { page: data.page, total: data.pages })}
              </span>
              <Link
                href={pageHref(Math.min(data.pages, data.page + 1))}
                aria-disabled={data.page === data.pages}
                className={cn(
                  "rounded-full px-4 py-2 font-semibold",
                  data.page === data.pages
                    ? "pointer-events-none opacity-40"
                    : "hover:bg-accent",
                )}
              >
                {tCommon("next")}
              </Link>
            </nav>
          )}
        </>
      )}

      {view === "board" && <OrderBoard orders={boardOrders} />}
    </div>
  );
}

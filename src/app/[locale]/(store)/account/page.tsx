import type { Metadata } from "next";
import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { getCustomerSession } from "@/features/account/api/session";
import { getMyOrders } from "@/features/account/api/orders";
import { AccountPanel } from "@/features/account/components/account-panel";
import { AuthForm } from "@/features/account/components/auth-form";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { formatDate, formatPrice } from "@/shared/lib/format";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("account");
  // Never index a personal page, and never let one be cached by a shared proxy.
  return { title: t("title"), robots: { index: false, follow: false } };
}

const FULFILLMENT_KEY = {
  new: "statusNew",
  confirmed: "statusConfirmed",
  packed: "statusPacked",
  shipped: "statusShipped",
  delivered: "statusDelivered",
  cancelled: "statusCancelled",
  returned: "statusReturned",
} as const;

export default async function AccountPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  // /auth/callback sends people back here when a confirmation or reset link is dead.
  const authFailed = (await searchParams).auth === "failed";
  setRequestLocale(locale);
  const t = await getTranslations("account");
  const tOrder = await getTranslations("order");
  const currentLocale = (await getLocale()) as Locale;

  const session = await getCustomerSession();
  const orders = session ? await getMyOrders() : [];

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-8">
      <div>
        <h1 className="font-display text-3xl font-semibold sm:text-4xl">
          {session ? t("title") : t("signedOutTitle")}
        </h1>
        <p className="mt-1 text-muted-foreground">
          {session ? t("subtitle") : t("signedOutSubtitle")}
        </p>
      </div>

      {authFailed && (
        <p
          role="alert"
          className="rounded-xl bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
        >
          {t("linkExpired")}
        </p>
      )}

      {session ? (
        <>
          <AccountPanel session={session} />

          <section className="rounded-2xl bg-card p-6 shadow-sm sm:p-8">
            <h2 className="font-display mb-4 text-xl font-semibold">
              {t("ordersTitle")}
            </h2>
            {orders.length === 0 ? (
              <div className="flex flex-col items-start gap-3">
                <p className="text-muted-foreground">{t("noOrders")}</p>
                <Link
                  href="/shop"
                  className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
                >
                  {t("startShopping")}
                </Link>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {orders.map((order) => (
                  <li key={order.id}>
                    <Link
                      href={`/order/${order.accessToken}`}
                      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 hover:text-magenta"
                    >
                      <div className="min-w-0">
                        <p className="price text-sm font-semibold">
                          {order.orderNumber}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatDate(order.createdAt, currentLocale)}
                          {" · "}
                          {t("itemCount", { count: order.itemCount })}
                        </p>
                      </div>
                      <div className="shrink-0 text-end">
                        <p className="price text-sm font-semibold">
                          {formatPrice(order.totalEgp)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {tOrder(FULFILLMENT_KEY[order.fulfillmentStatus])}
                        </p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      ) : (
        <AuthForm />
      )}
    </div>
  );
}

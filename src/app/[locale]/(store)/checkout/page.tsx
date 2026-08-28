import { getTranslations, setRequestLocale } from "next-intl/server";
import { getShippingZones } from "@/features/catalog/api/catalog";
import { loadSettings } from "@/features/catalog/api/load-settings";
import { CheckoutForm } from "@/features/checkout/components/checkout-form";

export default async function CheckoutPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("checkout");
  const [zones, settings] = await Promise.all([
    getShippingZones().catch(() => []),
    loadSettings(),
  ]);

  return (
    <div className="mx-auto max-w-xl px-4 py-8">
      <h1 className="mb-6 font-display text-3xl font-semibold">{t("title")}</h1>
      <CheckoutForm
        zones={zones}
        freeShippingThresholdEgp={settings.freeShippingThresholdEgp}
        codFeeEgp={settings.codFeeEgp}
      />
    </div>
  );
}

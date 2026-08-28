import { setRequestLocale } from "next-intl/server";
import { loadSettings } from "@/features/catalog/api/load-settings";
import { CartView } from "@/features/cart/components/cart-view";

export default async function CartPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const settings = await loadSettings();

  return (
    <CartView freeShippingThresholdEgp={settings.freeShippingThresholdEgp} />
  );
}

import { cookies } from "next/headers";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { loadSettings } from "@/features/catalog/api/load-settings";
import { formatPhone, formatPrice } from "@/shared/lib/format";
import { whatsappLink } from "@/shared/lib/phone";
import {
  ANNOUNCEMENT_COOKIE,
  AnnouncementBar,
} from "@/shared/ui/storefront/announcement-bar";
import { BottomNav } from "@/shared/ui/storefront/bottom-nav";
import { Footer } from "@/shared/ui/storefront/footer";
import { Header } from "@/shared/ui/storefront/header";

export default async function StoreLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations();
  const settings = await loadSettings();

  const message =
    (locale === "ar" ? settings.announcementAr : settings.announcementEn) ??
    (settings.freeShippingThresholdEgp != null
      ? t("announcement.freeShipping", {
          amount: formatPrice(settings.freeShippingThresholdEgp),
        })
      : null);
  // Dismissal is a cookie so the server never renders a bar the user closed —
  // zero flash, zero layout shift.
  const dismissed = (await cookies()).get(ANNOUNCEMENT_COOKIE)?.value;
  const announcement =
    message && dismissed !== encodeURIComponent(message) ? message : null;

  const navItems = [
    { href: "/shop", label: t("nav.shop") },
    { href: "/brands", label: t("nav.brands") },
    { href: "/offers", label: t("nav.offers") },
    { href: "/consultation", label: t("nav.consultation") },
  ];

  return (
    <div className="flex min-h-dvh flex-col pb-[calc(64px+env(safe-area-inset-bottom))] md:pb-0">
      {announcement && <AnnouncementBar message={announcement} />}
      <Header navItems={navItems} />
      <main className="flex-1">{children}</main>
      <Footer
        whatsappHref={
          settings.whatsappNumber ? whatsappLink(settings.whatsappNumber) : null
        }
        phoneDisplay={
          settings.whatsappNumber ? formatPhone(settings.whatsappNumber) : null
        }
      />
      <BottomNav />
    </div>
  );
}

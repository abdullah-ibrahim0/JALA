import { cookies } from "next/headers";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getCustomerSession } from "@/features/account/api/session";
import { AccountSync } from "@/features/account/components/account-sync";
import { getCategories } from "@/features/catalog/api/catalog";
import {
  buildCategoryTree,
  navigationCategories,
} from "@/features/catalog/category-tree";
import { loadSettings } from "@/features/catalog/api/load-settings";
import type { Locale } from "@/i18n/routing";
import { pickLocalized } from "@/shared/lib/localized";
import { formatPhone, formatPrice } from "@/shared/lib/format";
import { whatsappLink } from "@/shared/lib/phone";
import {
  ANNOUNCEMENT_COOKIE,
  AnnouncementBar,
} from "@/shared/ui/storefront/announcement-bar";
import { CartDrawer } from "@/features/cart/components/cart-drawer";
import { FloatingConsultation } from "@/features/consultation/components/floating-consultation";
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
  const [settings, categories, session] = await Promise.all([
    loadSettings(),
    getCategories().catch(() => []),
    getCustomerSession().catch(() => null),
  ]);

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
    { href: "/brands", label: t("nav.brands") },
    { href: "/offers", label: t("nav.offers") },
    { href: "/consultation", label: t("nav.consultation") },
  ];
  // Departments drive the primary navigation, their children fill the mega-menu.
  // A department's roll-up count decides whether it appears at all — products hang
  // off the children, so Hair/Body/Fragrance hold none of their own.
  const label = (c: { nameEn: string; nameAr: string | null }) =>
    pickLocalized(locale as Locale, c.nameEn, c.nameAr);
  const categoryTree = navigationCategories(buildCategoryTree(categories)).map(
    ({ category, children }) => ({
      href: `/c/${category.slug}`,
      label: label(category),
      children: children
        .filter((child) => child.productCount > 0)
        .map((child) => ({ href: `/c/${child.slug}`, label: label(child) })),
    }),
  );

  return (
    <div className="flex min-h-dvh flex-col pb-[calc(64px+env(safe-area-inset-bottom))] md:pb-0">
      {announcement && <AnnouncementBar message={announcement} />}
      <Header
        navItems={navItems}
        categories={categoryTree}
        signedIn={session !== null}
      />
      <main className="flex-1">{children}</main>
      <Footer
        whatsappHref={
          settings.whatsappNumber ? whatsappLink(settings.whatsappNumber) : null
        }
        phoneDisplay={
          settings.whatsappNumber ? formatPhone(settings.whatsappNumber) : null
        }
      />
      <BottomNav signedIn={session !== null} />
      {/* Mirrors the cart and wishlist to the database while signed in; renders
          nothing, and does nothing at all for guests. */}
      <AccountSync userId={session?.userId ?? null} />
      <FloatingConsultation
        whatsappHref={
          settings.whatsappNumber ? whatsappLink(settings.whatsappNumber) : null
        }
      />
      <CartDrawer />
    </div>
  );
}

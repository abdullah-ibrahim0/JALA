"use client";

import {
  ChartLineUp,
  ChatCircleDots,
  DotsThreeOutline,
  Gift,
  HouseLine,
  List,
  ListChecks,
  Package,
  Receipt,
  SignOut,
  Sliders,
  Storefront,
  Tag,
  Truck,
  type Icon,
} from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { setAdminLocaleAction, signOutAction } from "../../auth/actions";
import { Wordmark } from "@/shared/ui/storefront/wordmark";
import { cn } from "@/lib/utils";

export interface AdminNavItem {
  key: string;
  href: string;
  icon: Icon;
}

/** Only routes that exist ship in the nav — no dead links (BRIEF §0.5). */
export const ADMIN_NAV: AdminNavItem[] = [
  { key: "dashboard", href: "/admin", icon: ChartLineUp },
  { key: "orders", href: "/admin/orders", icon: Receipt },
  { key: "products", href: "/admin/products", icon: Package },
  { key: "brands", href: "/admin/brands", icon: Tag },
  { key: "categories", href: "/admin/categories", icon: ListChecks },
  { key: "offers", href: "/admin/offers", icon: Gift },
  { key: "homepage", href: "/admin/homepage", icon: HouseLine },
  { key: "shipping", href: "/admin/shipping", icon: Truck },
  { key: "consultations", href: "/admin/consultations", icon: ChatCircleDots },
  { key: "settings", href: "/admin/settings", icon: Sliders },
];

/**
 * The four the owner touches daily. Everything else lives in the drawer — a 10-cell
 * bottom bar on a 390px phone gives each tab 39px, under the 44px touch minimum, and
 * truncates every label to nothing.
 */
const MOBILE_PRIMARY = ["dashboard", "orders", "products", "consultations"];

/**
 * Admin chrome (BRIEF §11): sidebar on ≥1024px, bottom tabs on phones (the owner runs
 * this from a phone as often as a laptop). Locale switch + logout in the top bar.
 *
 * Phones get four primary tabs plus a "More" drawer holding every enabled page — the
 * bottom bar alone could not reach Categories, Offers, Homepage, Shipping or Settings.
 */
export function AdminShell({
  children,
  userLabel,
  enabledKeys,
}: {
  children: React.ReactNode;
  userLabel: string;
  enabledKeys: string[];
}) {
  const t = useTranslations("admin");
  const locale = useLocale();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const items = ADMIN_NAV.filter((i) => enabledKeys.includes(i.key));
  const mobileItems = items.filter((i) => MOBILE_PRIMARY.includes(i.key));
  const isActive = (href: string) =>
    href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
  // "More" reads as current whenever the open page isn't one of the four tabs.
  const inDrawerOnly = !mobileItems.some((i) => isActive(i.href));

  return (
    <div className="flex min-h-dvh">
      {/* Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-e border-border bg-card lg:flex">
        <div className="flex h-16 items-center gap-2 border-b border-border px-5">
          <Wordmark size="sm" animate={false} />
          <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-bold tracking-wider text-foreground uppercase">
            {t("badge")}
          </span>
        </div>
        <nav
          className="flex flex-1 flex-col gap-0.5 p-3"
          aria-label={t("nav.label")}
        >
          {items.map(({ key, href, icon: NavIcon }) => (
            <Link
              key={key}
              href={href}
              aria-current={isActive(href) ? "page" : undefined}
              className={cn(
                "flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors",
                isActive(href)
                  ? "bg-primary text-primary-foreground"
                  : "text-foreground hover:bg-accent",
              )}
            >
              <NavIcon
                size={20}
                weight={isActive(href) ? "fill" : "regular"}
                aria-hidden="true"
              />
              {t(`nav.${key}`)}
            </Link>
          ))}
        </nav>
        <div className="border-t border-border p-3">
          <Link
            href="/"
            className="flex h-10 items-center gap-3 rounded-xl px-3 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <Storefront size={20} aria-hidden="true" />
            {t("nav.viewStore")}
          </Link>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-0">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-card/95 px-4 backdrop-blur-sm lg:px-6">
          <div className="flex items-center gap-2 lg:hidden">
            <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t("nav.openMenu")}
                  className="-ms-2"
                >
                  <List size={22} aria-hidden="true" />
                </Button>
              </SheetTrigger>
              <AdminNavDrawer
                items={items}
                isActive={isActive}
                onNavigate={() => setDrawerOpen(false)}
              />
            </Sheet>
            <Wordmark size="sm" animate={false} />
            <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-bold tracking-wider uppercase">
              {t("badge")}
            </span>
          </div>
          <div className="hidden text-sm text-muted-foreground lg:block">
            {userLabel}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                startTransition(() =>
                  setAdminLocaleAction(locale === "ar" ? "en" : "ar"),
                )
              }
              lang={locale === "ar" ? "en" : "ar"}
              className="h-9 rounded-full px-3 text-sm font-semibold hover:bg-accent disabled:opacity-50"
            >
              {t("switchLocale")}
            </button>
            <form action={signOutAction}>
              <Button
                type="submit"
                variant="ghost"
                size="sm"
                className="gap-1.5"
              >
                <SignOut size={16} aria-hidden="true" />
                {t("signOut")}
              </Button>
            </form>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>

      {/* Mobile tabs: four primary destinations + everything else in the drawer */}
      <nav
        aria-label={t("nav.label")}
        className="fixed inset-x-0 bottom-0 z-30 grid h-16 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
        style={{
          gridTemplateColumns: `repeat(${mobileItems.length + 1}, minmax(0, 1fr))`,
        }}
      >
        {mobileItems.map(({ key, href, icon: NavIcon }) => (
          <Link
            key={key}
            href={href}
            aria-current={isActive(href) ? "page" : undefined}
            className={cn(
              "flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium",
              isActive(href) ? "text-magenta" : "text-muted-foreground",
            )}
          >
            <NavIcon
              size={22}
              weight={isActive(href) ? "fill" : "regular"}
              aria-hidden="true"
            />
            <span className="max-w-full truncate px-1">{t(`nav.${key}`)}</span>
          </Link>
        ))}
        <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
          <SheetTrigger asChild>
            <button
              type="button"
              aria-current={inDrawerOnly ? "page" : undefined}
              className={cn(
                "flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium",
                inDrawerOnly ? "text-magenta" : "text-muted-foreground",
              )}
            >
              <DotsThreeOutline
                size={22}
                weight={inDrawerOnly ? "fill" : "regular"}
                aria-hidden="true"
              />
              <span className="max-w-full truncate px-1">{t("nav.more")}</span>
            </button>
          </SheetTrigger>
          <AdminNavDrawer
            items={items}
            isActive={isActive}
            onNavigate={() => setDrawerOpen(false)}
          />
        </Sheet>
      </nav>
    </div>
  );
}

/**
 * Every enabled admin page, reachable from a phone. Slides from the START edge so it
 * flips with the locale, and closes on navigation so the owner isn't left with a panel
 * over the page they just opened.
 */
function AdminNavDrawer({
  items,
  isActive,
  onNavigate,
}: {
  items: AdminNavItem[];
  isActive: (href: string) => boolean;
  onNavigate: () => void;
}) {
  const t = useTranslations("admin");

  return (
    <SheetContent side="start" className="flex w-72 flex-col gap-0 p-0">
      <SheetHeader className="border-b border-border">
        <SheetTitle className="flex items-center gap-2">
          <Wordmark size="sm" animate={false} />
          <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-bold tracking-wider uppercase">
            {t("badge")}
          </span>
        </SheetTitle>
      </SheetHeader>
      <nav
        aria-label={t("nav.label")}
        className="scrollbar-thin flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto p-3"
      >
        {items.map(({ key, href, icon: NavIcon }) => (
          <Link
            key={key}
            href={href}
            onClick={onNavigate}
            aria-current={isActive(href) ? "page" : undefined}
            className={cn(
              "flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors",
              isActive(href)
                ? "bg-primary text-primary-foreground"
                : "text-foreground hover:bg-accent",
            )}
          >
            <NavIcon
              size={20}
              weight={isActive(href) ? "fill" : "regular"}
              aria-hidden="true"
            />
            {t(`nav.${key}`)}
          </Link>
        ))}
      </nav>
      <div className="border-t border-border p-3">
        <Link
          href="/"
          onClick={onNavigate}
          className="flex h-11 items-center gap-3 rounded-xl px-3 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <Storefront size={20} aria-hidden="true" />
          {t("nav.viewStore")}
        </Link>
      </div>
    </SheetContent>
  );
}

"use client";

import {
  Heart,
  List,
  MagnifyingGlass,
  ShoppingBagOpen,
} from "@phosphor-icons/react";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useCartCount } from "@/features/cart/store";
import { Link, usePathname } from "@/i18n/navigation";
import { LanguageSwitcher } from "./language-switcher";

export interface HeaderNavItem {
  href: string;
  label: string;
}

/**
 * Storefront header v2 (BRIEF §8.2 #2, look per DECISIONS D-012).
 * Row 1: menu (mobile) · logo · prominent search bar (desktop) · actions.
 * Row 2 (desktop): category navigation from the live catalog.
 * Mobile: full-width search bar under row 1; categories live in the start-edge sheet.
 */
export function Header({
  navItems,
  categoryItems,
}: {
  navItems: HeaderNavItem[];
  categoryItems: HeaderNavItem[];
}) {
  const t = useTranslations();
  const cartCount = useCartCount();
  const [menuOpen, setMenuOpen] = useState(false);
  // The search page has its own live input — never show two search bars.
  const onSearchPage = usePathname() === "/search";

  const searchBar = (
    <Link
      href="/search"
      className="flex h-11 w-full items-center gap-2.5 rounded-full border border-border bg-card px-4 text-sm text-muted-foreground shadow-sm transition-colors hover:border-magenta focus-visible:outline-2 focus-visible:outline-ring"
    >
      <MagnifyingGlass size={18} aria-hidden="true" />
      <span className="truncate">{t("home.searchBar")}</span>
    </Link>
  );

  return (
    <header className="sticky top-0 z-40 bg-card/95 shadow-sm backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-3 sm:px-4 lg:gap-6">
        {/* Mobile menu — slides from the START edge (logical, flips in RTL) */}
        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              aria-label={t("nav.openMenu")}
            >
              <List size={22} aria-hidden="true" />
            </Button>
          </SheetTrigger>
          <SheetContent side="start" className="w-80">
            <SheetHeader>
              <SheetTitle className="font-display text-2xl text-magenta">
                {t("common.brand")}
              </SheetTitle>
            </SheetHeader>
            <nav className="flex flex-col gap-0.5 px-2">
              {categoryItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-xl px-3 py-2.5 text-base font-semibold transition-colors hover:bg-accent"
                  onClick={() => setMenuOpen(false)}
                >
                  {item.label}
                </Link>
              ))}
              <span className="my-2 border-t border-border" />
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-xl px-3 py-2.5 text-base font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                  onClick={() => setMenuOpen(false)}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </SheetContent>
        </Sheet>

        {/* Logo */}
        <Link
          href="/"
          className="flex shrink-0 items-baseline px-1 focus-visible:outline-2 focus-visible:outline-ring"
        >
          <span className="font-display text-2xl tracking-tight text-magenta">
            {t("common.brand")}
          </span>
        </Link>

        {/* Desktop search bar */}
        {!onSearchPage && (
          <div className="mx-auto hidden w-full max-w-xl md:block">
            {searchBar}
          </div>
        )}

        <div className="ms-auto flex items-center gap-0.5 sm:gap-1 md:ms-0">
          <LanguageSwitcher />
          <Button variant="ghost" size="icon" asChild className="md:hidden">
            <Link href="/search" aria-label={t("nav.search")}>
              <MagnifyingGlass size={21} aria-hidden="true" />
            </Link>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            asChild
            className="hidden sm:inline-flex"
          >
            <Link href="/wishlist" aria-label={t("nav.wishlist")}>
              <Heart size={21} aria-hidden="true" />
            </Link>
          </Button>
          <Button variant="ghost" size="icon" asChild className="relative">
            <Link
              href="/cart"
              aria-label={t("cart.badgeLabel", { count: cartCount })}
            >
              <ShoppingBagOpen size={21} aria-hidden="true" />
              {cartCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute -top-0.5 -end-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold leading-none text-primary-foreground"
                >
                  <span className="price">{cartCount}</span>
                </span>
              )}
            </Link>
          </Button>
        </div>
      </div>

      {/* Mobile search bar */}
      {!onSearchPage && (
        <div className="mx-auto max-w-6xl px-3 pb-3 md:hidden">{searchBar}</div>
      )}

      {/* Desktop category navigation */}
      <nav
        aria-label={t("nav.menu")}
        className="hidden border-t border-border lg:block"
      >
        <div className="mx-auto flex max-w-6xl items-center gap-1 px-4">
          {categoryItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-md px-3 py-3 text-sm font-semibold text-foreground transition-colors hover:text-magenta"
            >
              {item.label}
            </Link>
          ))}
          <span
            className="mx-2 h-5 border-s border-border"
            aria-hidden="true"
          />
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-md px-3 py-3 text-sm font-medium text-muted-foreground transition-colors hover:text-magenta"
            >
              {item.label}
            </Link>
          ))}
        </div>
      </nav>
    </header>
  );
}

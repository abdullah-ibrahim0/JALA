"use client";

import {
  Heart,
  List,
  MagnifyingGlass,
  ShoppingBagOpen,
  User,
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
import { Link } from "@/i18n/navigation";
import { LanguageSwitcher } from "./language-switcher";

interface HeaderNavItem {
  href: string;
  label: string;
}

/**
 * Storefront header (BRIEF §8.2 #2). Mobile: menu + logo + search + cart.
 * The cart count announces contextually for screen readers (live-badge guideline).
 */
export function Header({ navItems }: { navItems: HeaderNavItem[] }) {
  const t = useTranslations();
  const cartCount = useCartCount();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-1 px-3 sm:h-16 sm:px-4">
        {/* Mobile menu — slides from the START edge (logical, flips in RTL) */}
        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              aria-label={t("nav.openMenu")}
            >
              <List size={22} aria-hidden="true" />
            </Button>
          </SheetTrigger>
          <SheetContent side="start" className="w-80">
            <SheetHeader>
              <SheetTitle className="font-display text-2xl text-primary">
                {t("common.brand")}
              </SheetTitle>
            </SheetHeader>
            <nav className="flex flex-col gap-1 px-2">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-lg px-3 py-2.5 text-base font-medium transition-colors hover:bg-accent"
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
          className="me-auto flex items-baseline gap-1.5 px-1 focus-visible:outline-2 focus-visible:outline-ring md:me-6"
        >
          <span className="font-display text-2xl font-semibold tracking-tight text-primary">
            {t("common.brand")}
          </span>
        </Link>

        {/* Desktop nav */}
        <nav className="me-auto hidden items-center gap-1 md:flex">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-md px-3 py-2 text-sm font-medium text-foreground transition-colors hover:text-primary"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-0.5 sm:gap-1">
          <LanguageSwitcher />
          <Button variant="ghost" size="icon" asChild>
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
            <Link href="/account" aria-label={t("nav.wishlist")}>
              <Heart size={21} aria-hidden="true" />
            </Link>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            asChild
            className="hidden sm:inline-flex"
          >
            <Link href="/account" aria-label={t("nav.account")}>
              <User size={21} aria-hidden="true" />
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
    </header>
  );
}

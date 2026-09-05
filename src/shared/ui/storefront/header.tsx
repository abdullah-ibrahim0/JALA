"use client";

import {
  CaretDown,
  Heart,
  List,
  MagnifyingGlass,
  ShoppingBagOpen,
  UserCircle,
} from "@phosphor-icons/react";
import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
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
import { Wordmark } from "./wordmark";

export interface HeaderNavItem {
  href: string;
  label: string;
}

export interface HeaderCategory extends HeaderNavItem {
  /** Sub-categories — the mega-menu panel on desktop, an accordion on mobile. */
  children: HeaderNavItem[];
}

/**
 * Storefront header v3 (BRIEF §8.2 #2, look per DECISIONS D-012).
 * Row 1: menu (mobile) · logo · prominent search bar (desktop) · actions.
 * Row 2 (desktop): the five departments, each opening a mega-menu of its children.
 * Mobile: full-width search bar under row 1; departments live in the start-edge sheet
 * as an accordion.
 *
 * The import took the catalog to 5 departments with ~28 children. Listing all 33 in
 * one bar was unreadable, so children moved into panels that open on hover **and** on
 * keyboard focus — `focus-within` means tabbing to a department reveals its links with
 * no JS and no focus trap.
 */
export function Header({
  navItems,
  categories,
  signedIn = false,
}: {
  navItems: HeaderNavItem[];
  categories: HeaderCategory[];
  /** Only changes the account icon's weight — nothing here is access control. */
  signedIn?: boolean;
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
          <SheetContent side="start" className="flex w-80 flex-col gap-0 p-0">
            <SheetHeader className="border-b border-border">
              <SheetTitle>
                <Wordmark animate={false} />
              </SheetTitle>
            </SheetHeader>
            <nav className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-2 py-2">
              <Link
                href="/shop"
                className="block rounded-xl px-3 py-2.5 text-base font-semibold transition-colors hover:bg-accent"
                onClick={() => setMenuOpen(false)}
              >
                {t("nav.shop")}
              </Link>
              <Accordion type="multiple" className="w-full">
                {categories.map((category) => (
                  <AccordionItem
                    key={category.href}
                    value={category.href}
                    className="border-b-0"
                  >
                    <AccordionTrigger className="rounded-xl px-3 py-2.5 text-base font-semibold hover:bg-accent hover:no-underline">
                      {category.label}
                    </AccordionTrigger>
                    <AccordionContent className="pb-1">
                      <Link
                        href={category.href}
                        className="block rounded-lg px-3 py-2 text-sm font-semibold text-magenta transition-colors hover:bg-accent"
                        onClick={() => setMenuOpen(false)}
                      >
                        {t("nav.allOf", { category: category.label })}
                      </Link>
                      {category.children.map((child) => (
                        <Link
                          key={child.href}
                          href={child.href}
                          className="block rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                          onClick={() => setMenuOpen(false)}
                        >
                          {child.label}
                        </Link>
                      ))}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
              <span className="my-2 block border-t border-border" />
              <Link
                href="/account"
                className="block rounded-xl px-3 py-2.5 text-base font-semibold transition-colors hover:bg-accent"
                onClick={() => setMenuOpen(false)}
              >
                {signedIn ? t("nav.account") : t("nav.signIn")}
              </Link>
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="block rounded-xl px-3 py-2.5 text-base font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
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
          <Wordmark />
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
          <Button
            variant="ghost"
            size="icon"
            asChild
            className="hidden sm:inline-flex"
          >
            <Link
              href="/account"
              aria-label={signedIn ? t("nav.account") : t("nav.signIn")}
            >
              <UserCircle
                size={21}
                weight={signedIn ? "fill" : "regular"}
                className={signedIn ? "text-magenta" : undefined}
                aria-hidden="true"
              />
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

      {/* Desktop department navigation + mega-menus */}
      <nav
        aria-label={t("nav.menu")}
        className="hidden border-t border-border lg:block"
      >
        <div className="mx-auto flex max-w-6xl items-center gap-1 px-4">
          <Link
            href="/shop"
            className="rounded-md px-3 py-3 text-sm font-semibold text-foreground transition-colors hover:text-magenta"
          >
            {t("nav.shop")}
          </Link>
          {categories.map((category) => (
            <div key={category.href} className="group static">
              <Link
                href={category.href}
                className="flex items-center gap-1 rounded-md px-3 py-3 text-sm font-semibold text-foreground transition-colors group-hover:text-magenta group-focus-within:text-magenta"
              >
                {category.label}
                {category.children.length > 0 && (
                  <CaretDown
                    size={11}
                    weight="bold"
                    aria-hidden="true"
                    className="opacity-50 transition-transform duration-200 group-hover:rotate-180 group-focus-within:rotate-180"
                  />
                )}
              </Link>
              {category.children.length > 0 && (
                <div
                  className="invisible absolute inset-x-0 top-full z-40 origin-top border-t border-border bg-card opacity-0 shadow-lg transition-[opacity,transform] duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100 motion-safe:-translate-y-1 motion-safe:group-hover:translate-y-0 motion-safe:group-focus-within:translate-y-0"
                >
                  <div className="mx-auto grid max-w-6xl grid-cols-4 gap-x-6 gap-y-1 px-4 py-5">
                    <Link
                      href={category.href}
                      className="col-span-4 mb-1 text-sm font-bold text-magenta hover:underline"
                    >
                      {t("nav.allOf", { category: category.label })}
                    </Link>
                    {category.children.map((child) => (
                      <Link
                        key={child.href}
                        href={child.href}
                        className="rounded-lg px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                      >
                        {child.label}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
          <span className="mx-2 h-5 border-s border-border" aria-hidden="true" />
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

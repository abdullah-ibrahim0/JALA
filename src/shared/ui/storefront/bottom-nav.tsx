"use client";

import {
  ChatCircleDots,
  House,
  MagnifyingGlass,
  ShoppingBagOpen,
} from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useCartCount } from "@/features/cart/store";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * Mobile bottom navigation (thumb zone). The free consultation is a first-class
 * destination here, not a floating bubble (BRIEF §10). Pages must keep
 * pb-[calc(64px+env(safe-area-inset-bottom))] so content never hides behind it.
 */
export function BottomNav() {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const cartCount = useCartCount();

  const items = [
    { href: "/", icon: House, label: t("home") },
    { href: "/search", icon: MagnifyingGlass, label: t("search") },
    { href: "/consultation", icon: ChatCircleDots, label: t("consultation") },
    {
      href: "/cart",
      icon: ShoppingBagOpen,
      label: t("cart"),
      badge: cartCount,
    },
  ] as const;

  return (
    <nav
      aria-label={t("menu")}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="grid h-16 grid-cols-4">
        {items.map(({ href, icon: Icon, label, ...rest }) => {
          const active =
            href === "/" ? pathname === "/" : pathname.startsWith(href);
          const badge = "badge" in rest ? rest.badge : 0;
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors",
                active ? "text-magenta" : "text-muted-foreground",
              )}
            >
              <span className="relative">
                <Icon
                  size={22}
                  weight={active ? "fill" : "regular"}
                  aria-hidden="true"
                />
                {badge > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-1 -end-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold leading-none text-primary-foreground"
                  >
                    <span className="price">{badge}</span>
                  </span>
                )}
              </span>
              <span className="max-w-full truncate px-1">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

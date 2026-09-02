"use client";

import { Minus, Plus, Trash } from "@phosphor-icons/react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { publicImageUrlClient } from "@/features/catalog/api/images";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { pickLocalized } from "@/shared/lib/localized";
import { Price } from "@/shared/ui/storefront/price";
import { ProductImage } from "@/shared/ui/storefront/product-image";
import { useCartStore, useCartSubtotal } from "../store";
import { useCartUiStore } from "../ui-store";

/**
 * Fast-checkout drawer (BRIEF §7.1: adding never navigates). Opens from the END edge
 * after any add-to-cart with the line items, subtotal, and a one-tap path to checkout.
 */
export function CartDrawer() {
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const { drawerOpen, closeDrawer } = useCartUiStore();
  const { items, setQuantity, removeItem } = useCartStore();
  const subtotal = useCartSubtotal();
  const count = items.reduce((s, i) => s + i.quantity, 0);

  return (
    <Sheet open={drawerOpen} onOpenChange={(open) => !open && closeDrawer()}>
      <SheetContent side="end" className="flex w-full flex-col sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="font-display text-2xl">
            {t("cart.drawerTitle")}
          </SheetTitle>
          <p role="status" className="text-sm text-muted-foreground">
            {t("cart.count", { count })}
          </p>
        </SheetHeader>

        <ul className="flex-1 divide-y divide-border overflow-y-auto px-4">
          {items.map((item) => {
            const name = pickLocalized(locale, item.nameEn, item.nameAr);
            return (
              <li key={item.variantId} className="flex gap-3 py-3">
                <div className="w-16 shrink-0">
                  <ProductImage
                    src={
                      item.imagePath
                        ? publicImageUrlClient("product-images", item.imagePath)
                        : null
                    }
                    alt={name}
                    sizes="64px"
                    className="rounded-lg bg-muted"
                  />
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  {item.brandName && (
                    <p className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                      {item.brandName}
                    </p>
                  )}
                  <p className="line-clamp-2 text-sm font-semibold leading-snug">
                    {name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {pickLocalized(
                      locale,
                      item.variantLabelEn,
                      item.variantLabelAr,
                    )}
                  </p>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <div
                      className="flex items-center rounded-full border border-border"
                      role="group"
                      aria-label={t("cart.quantity")}
                    >
                      <button
                        type="button"
                        aria-label="−"
                        onClick={() =>
                          setQuantity(item.variantId, item.quantity - 1)
                        }
                        className="flex h-9 w-9 items-center justify-center rounded-full hover:text-magenta"
                      >
                        <Minus size={13} aria-hidden="true" />
                      </button>
                      <span className="price min-w-6 text-center text-sm font-semibold">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label="+"
                        onClick={() =>
                          setQuantity(item.variantId, item.quantity + 1)
                        }
                        className="flex h-9 w-9 items-center justify-center rounded-full hover:text-magenta"
                      >
                        <Plus size={13} aria-hidden="true" />
                      </button>
                    </div>
                    <Price
                      finalEgp={item.unitPriceEgp * item.quantity}
                      className="text-sm"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  aria-label={t("cart.remove", { name })}
                  onClick={() => removeItem(item.variantId)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center self-start rounded-full text-muted-foreground hover:text-destructive"
                >
                  <Trash size={16} aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>

        <div className="flex flex-col gap-3 border-t border-border p-4">
          <div className="flex items-center justify-between text-sm">
            <span>{t("cart.subtotal")}</span>
            <Price finalEgp={subtotal} className="text-base" />
          </div>
          <p className="text-xs text-muted-foreground">
            {t("cart.shipping")}
            {" · "}
            {t("cart.shippingAtCheckout")}
          </p>
          <Button
            asChild
            size="lg"
            className="h-12 w-full text-base"
            onClick={closeDrawer}
          >
            <Link href="/checkout">{t("cart.checkoutNow")}</Link>
          </Button>
          <div className="flex gap-2">
            <Button
              asChild
              variant="secondary"
              className="flex-1"
              onClick={closeDrawer}
            >
              <Link href="/cart">{t("cart.viewCart")}</Link>
            </Button>
            <Button variant="ghost" className="flex-1" onClick={closeDrawer}>
              {t("cart.continueShopping")}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

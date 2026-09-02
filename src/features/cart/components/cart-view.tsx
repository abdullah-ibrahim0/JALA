"use client";

import { Minus, Plus, Trash } from "@phosphor-icons/react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { publicImageUrlClient } from "@/features/catalog/api/images";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { formatPrice } from "@/shared/lib/format";
import { pickLocalized } from "@/shared/lib/localized";
import { Price } from "@/shared/ui/storefront/price";
import { ProductImage } from "@/shared/ui/storefront/product-image";
import { useCartStore, useCartSubtotal } from "../store";

/** Cart page (BRIEF §7.1): guest-first, quantity steppers ≥44px, free-shipping nudge. */
export function CartView({
  freeShippingThresholdEgp,
}: {
  freeShippingThresholdEgp: number | null;
}) {
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const { items, setQuantity, removeItem } = useCartStore();
  const subtotal = useCartSubtotal();
  const count = items.reduce((s, i) => s + i.quantity, 0);

  if (items.length === 0) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-20 text-center">
        <h1 className="font-display text-3xl font-semibold">
          {t("cart.empty")}
        </h1>
        <p className="text-muted-foreground">{t("cart.emptyHint")}</p>
        <Link
          href="/shop"
          className="mt-3 rounded-lg bg-primary px-6 py-3 font-semibold text-primary-foreground hover:bg-primary-pressed"
        >
          {t("cart.emptyCta")}
        </Link>
      </div>
    );
  }

  const remaining =
    freeShippingThresholdEgp != null
      ? Math.max(0, freeShippingThresholdEgp - subtotal)
      : null;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="mb-1 font-display text-3xl font-semibold">
        {t("cart.title")}
      </h1>
      <p
        role="status"
        aria-atomic="true"
        className="mb-6 text-sm text-muted-foreground"
      >
        {t("cart.count", { count })}
      </p>

      {remaining != null && (
        <div className="mb-6 rounded-xl bg-surface-blush px-4 py-3 text-sm font-medium">
          {remaining > 0
            ? t("cart.freeShippingProgress", { amount: formatPrice(remaining) })
            : t("cart.freeShippingReached")}
        </div>
      )}

      <ul className="divide-y divide-border">
        {items.map((item) => {
          const name = pickLocalized(locale, item.nameEn, item.nameAr);
          const label = pickLocalized(
            locale,
            item.variantLabelEn,
            item.variantLabelAr,
          );
          return (
            <li key={item.variantId} className="flex gap-4 py-4">
              <Link
                href={`/p/${item.productSlug}`}
                className="w-20 shrink-0"
                tabIndex={-1}
                aria-hidden="true"
              >
                <ProductImage
                  src={
                    item.imagePath
                      ? publicImageUrlClient("product-images", item.imagePath)
                      : null
                  }
                  alt={name}
                  sizes="80px"
                />
              </Link>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                {item.brandName && (
                  <p className="text-xs text-muted-foreground">
                    {item.brandName}
                  </p>
                )}
                <Link
                  href={`/p/${item.productSlug}`}
                  className="line-clamp-2 text-sm font-medium hover:text-magenta"
                >
                  {name}
                </Link>
                <p className="text-xs text-muted-foreground">{label}</p>
                <div className="mt-auto flex items-center justify-between gap-3 pt-1">
                  <div
                    className="flex items-center rounded-lg border border-border"
                    role="group"
                    aria-label={t("cart.quantity")}
                  >
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-11 w-11"
                      aria-label="−"
                      onClick={() =>
                        setQuantity(item.variantId, item.quantity - 1)
                      }
                    >
                      <Minus size={14} aria-hidden="true" />
                    </Button>
                    <span className="price min-w-8 text-center text-sm font-semibold">
                      {item.quantity}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-11 w-11"
                      aria-label="+"
                      onClick={() =>
                        setQuantity(item.variantId, item.quantity + 1)
                      }
                    >
                      <Plus size={14} aria-hidden="true" />
                    </Button>
                  </div>
                  <Price finalEgp={item.unitPriceEgp * item.quantity} />
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-11 w-11 self-start text-muted-foreground hover:text-destructive"
                aria-label={t("cart.remove", { name })}
                onClick={() => removeItem(item.variantId)}
              >
                <Trash size={18} aria-hidden="true" />
              </Button>
            </li>
          );
        })}
      </ul>

      <div className="mt-6 flex flex-col gap-3 rounded-xl border border-border p-4">
        <div className="flex items-center justify-between text-sm">
          <span>{t("cart.subtotal")}</span>
          <Price finalEgp={subtotal} />
        </div>
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>{t("cart.shipping")}</span>
          <span>{t("cart.shippingAtCheckout")}</span>
        </div>
        <Button asChild size="lg" className="mt-2 w-full text-base">
          <Link href="/checkout">{t("cart.checkout")}</Link>
        </Button>
      </div>
    </div>
  );
}

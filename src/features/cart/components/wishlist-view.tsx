"use client";

import { Heart, ShoppingBagOpen } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  getWishlistCards,
  type WishlistCard,
} from "@/features/catalog/api/catalog-client";
import {
  publicImageUrlClient,
  shippedProductImages,
} from "@/features/catalog/api/images";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { formatPrice } from "@/shared/lib/format";
import { pickLocalized } from "@/shared/lib/localized";
import { ProductImage } from "@/shared/ui/storefront/product-image";
import { useCartStore } from "../store";
import { useCartUiStore } from "../ui-store";
import { useWishlistStore } from "../wishlist-store";

/** Wishlist page: guest-first (ids in localStorage), product data fetched client-side. */
export function WishlistView() {
  const t = useTranslations("wishlist");
  const tCommon = useTranslations("common");
  const locale = useLocale() as Locale;
  const addItem = useCartStore((s) => s.addItem);
  const openDrawer = useCartUiStore((s) => s.openDrawer);
  const ids = useWishlistStore((s) => s.productIds);
  const toggle = useWishlistStore((s) => s.toggle);
  const [cards, setCards] = useState<WishlistCard[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    getWishlistCards(ids)
      .then((result) => {
        if (!cancelled) setCards(result);
      })
      .catch(() => {
        if (!cancelled) setCards([]);
      });
    return () => {
      cancelled = true;
    };
  }, [ids]);

  function addToCart(card: WishlistCard) {
    if (!card.variantId) return;
    addItem({
      variantId: card.variantId,
      productSlug: card.slug,
      nameEn: card.nameEn,
      nameAr: card.nameAr,
      brandName: card.brandNameEn,
      variantLabelEn: card.variantLabelEn ?? "",
      variantLabelAr: card.variantLabelAr,
      imagePath: card.imagePath,
      unitPriceEgp: card.priceEgp,
    });
    openDrawer();
  }

  if (cards !== null && cards.length === 0) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-20 text-center">
        <Heart size={40} className="text-magenta" aria-hidden="true" />
        <h1 className="font-display text-3xl">{t("empty")}</h1>
        <p className="text-muted-foreground">{t("emptyHint")}</p>
        <Button asChild size="lg" className="mt-3">
          <Link href="/shop">{t("emptyCta")}</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="mb-1 font-display text-3xl">{t("title")}</h1>
      <p className="price mb-6 text-sm text-muted-foreground">
        {cards ? t("count", { count: cards.length }) : "…"}
      </p>
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {(cards ?? []).map((card) => {
          const shipped = shippedProductImages(card.slug)[0]?.path ?? null;
          const image = shipped
            ? shipped
            : card.imagePath
              ? publicImageUrlClient("product-images", card.imagePath)
              : null;
          const name = pickLocalized(locale, card.nameEn, card.nameAr);
          return (
            <li
              key={card.id}
              className="flex flex-col gap-2 rounded-2xl bg-card p-2.5 shadow-sm"
            >
              <Link href={`/p/${card.slug}`}>
                <ProductImage
                  src={image}
                  alt={name}
                  sizes="(max-width: 640px) 50vw, 33vw"
                  className="rounded-xl bg-muted"
                />
              </Link>
              <div className="px-1.5">
                {card.brandNameEn && (
                  <p className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                    {pickLocalized(locale, card.brandNameEn, card.brandNameAr)}
                  </p>
                )}
                <Link
                  href={`/p/${card.slug}`}
                  className="line-clamp-2 text-sm font-semibold hover:text-magenta"
                >
                  {name}
                </Link>
                <p className="price mt-1 font-semibold">
                  {formatPrice(card.priceEgp)}
                </p>
              </div>
              {/* The point of a wishlist is buying from it. Adding is primary;
                  removing is the quiet secondary action beside it. */}
              <div className="flex gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  disabled={!card.variantId}
                  onClick={() => addToCart(card)}
                  className="min-w-0 flex-1 gap-1.5"
                >
                  <ShoppingBagOpen size={15} aria-hidden="true" />
                  <span className="truncate">
                    {card.variantId ? t("addToCart") : tCommon("outOfStock")}
                  </span>
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  aria-label={t("remove", { name })}
                  onClick={() => toggle(card.id)}
                  className="shrink-0 px-2.5"
                >
                  <Heart
                    size={16}
                    weight="fill"
                    className="text-magenta"
                    aria-hidden="true"
                  />
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

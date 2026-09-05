"use client";

import { Heart, Plus } from "@phosphor-icons/react";
import { useLocale, useTranslations } from "next-intl";
import { useCartStore } from "@/features/cart/store";
import { useCartUiStore } from "@/features/cart/ui-store";
import { useWishlistStore } from "@/features/cart/wishlist-store";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { publicImageUrlClient } from "@/features/catalog/api/images";
import { pickLocalized } from "@/shared/lib/localized";
import { displayBrandName } from "../house-brand";
import { Price } from "@/shared/ui/storefront/price";
import { ProductImage } from "@/shared/ui/storefront/product-image";
import type { ProductCardData } from "../types";

/**
 * Product card v3 (BRIEF §8.3): quiet and premium — white packshot, ONE badge,
 * brand / name / bold price, wishlist heart, and a round plum add button on the
 * image. Adding opens the cart drawer; it never navigates (§7.1).
 */
export function ProductCard({ data }: { data: ProductCardData }) {
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const addItem = useCartStore((s) => s.addItem);
  const openDrawer = useCartUiStore((s) => s.openDrawer);
  const wishlisted = useWishlistStore((s) =>
    s.productIds.includes(data.product.id),
  );
  const toggleWishlist = useWishlistStore((s) => s.toggle);

  const { product, price, isFromPrice, isNew } = data;
  const name = pickLocalized(locale, product.nameEn, product.nameAr);
  // null for the import's un-branded bucket — the card then shows no brand line.
  const brandName = displayBrandName(
    product.brand.slug,
    pickLocalized(locale, product.brand.nameEn, product.brand.nameAr),
  );
  const image = product.images[0]
    ? publicImageUrlClient("product-images", product.images[0].path)
    : null;
  const defaultVariant =
    product.variants.find((v) => v.isDefault && v.stockQty > 0) ??
    product.variants.find((v) => v.stockQty > 0);
  const soldOut = !defaultVariant;
  const shadeVariants = product.variants.filter((v) => v.shadeHex);

  function quickAdd() {
    if (!defaultVariant) return;
    addItem({
      variantId: defaultVariant.id,
      productSlug: product.slug,
      nameEn: product.nameEn,
      nameAr: product.nameAr,
      brandName:
        displayBrandName(product.brand.slug, product.brand.nameEn) ?? "",
      variantLabelEn: defaultVariant.labelEn,
      variantLabelAr: defaultVariant.labelAr,
      imagePath: product.images[0]?.path ?? null,
      unitPriceEgp: price.finalEgp,
    });
    openDrawer();
  }

  return (
    <article className="group relative flex h-full flex-col">
      <div className="relative overflow-hidden rounded-2xl bg-card shadow-sm transition-shadow duration-300 group-hover:shadow-lg">
        <Link href={`/p/${product.slug}`} tabIndex={-1} aria-hidden="true">
          <ProductImage
            src={image}
            alt={name}
            brandName={
              displayBrandName(product.brand.slug, product.brand.nameEn) ??
              undefined
            }
            zoom
            className="rounded-2xl bg-card"
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          />
        </Link>

        {/* One badge, in priority order: sold out → discount → new */}
        {soldOut ? (
          <span className="absolute start-3 top-3 rounded-full bg-foreground/80 px-2.5 py-1 text-xs font-semibold text-background">
            {t("common.outOfStock")}
          </span>
        ) : price.discountPercent != null ? (
          <span className="absolute start-3 top-3 rounded-full bg-magenta px-2.5 py-1 text-xs font-bold text-magenta-foreground">
            <span className="price">
              {t("product.discountBadge", { percent: price.discountPercent })}
            </span>
          </span>
        ) : isNew ? (
          <span className="absolute start-3 top-3 rounded-full bg-pink px-2.5 py-1 text-xs font-bold text-pink-foreground">
            {t("home.newBadge")}
          </span>
        ) : null}

        <button
          type="button"
          aria-label={
            wishlisted
              ? t("product.removeFromWishlist")
              : t("product.addToWishlist")
          }
          aria-pressed={wishlisted}
          onClick={() => toggleWishlist(product.id)}
          // z-10 is load-bearing: the title link below stretches an ::after over the
          // whole card, and without a stacking context above it every tap on the
          // heart landed on the link and opened the product instead.
          className="absolute end-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-card/90 text-foreground shadow-sm transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-ring"
        >
          <Heart
            size={18}
            weight={wishlisted ? "fill" : "regular"}
            className={wishlisted ? "text-magenta" : undefined}
            aria-hidden="true"
          />
        </button>

        {!soldOut && (
          <button
            type="button"
            onClick={quickAdd}
            aria-label={t("product.addShort", { name })}
            className="absolute end-3 bottom-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-plum text-card shadow-lg transition-all hover:scale-105 hover:bg-primary-pressed active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <Plus size={20} weight="bold" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-1 px-1 pt-3">
        {brandName && (
          <p className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
            {brandName}
          </p>
        )}
        <h3 className="line-clamp-2 text-sm font-medium leading-snug">
          <Link
            href={`/p/${product.slug}`}
            className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-2 focus-visible:outline-ring"
          >
            {name}
          </Link>
        </h3>
        <div className="mt-auto flex items-center justify-between gap-2 pt-1">
          <Price
            finalEgp={price.finalEgp}
            compareAtEgp={price.compareAtEgp}
            isFromPrice={isFromPrice}
            className="text-base font-bold"
          />
          {shadeVariants.length > 1 && (
            <div className="flex items-center gap-0.5" aria-hidden="true">
              {shadeVariants.slice(0, 4).map((v) => (
                <span
                  key={v.id}
                  className="h-3.5 w-3.5 rounded-full border border-border"
                  style={{ backgroundColor: v.shadeHex ?? undefined }}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

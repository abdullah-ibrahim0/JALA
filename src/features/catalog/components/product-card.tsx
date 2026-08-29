"use client";

import { Heart, ShoppingBagOpen } from "@phosphor-icons/react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useCartStore } from "@/features/cart/store";
import { useWishlistStore } from "@/features/cart/wishlist-store";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { publicImageUrlClient } from "@/features/catalog/api/images";
import { pickLocalized } from "@/shared/lib/localized";
import { Price } from "@/shared/ui/storefront/price";
import { ProductImage } from "@/shared/ui/storefront/product-image";
import type { ProductCardData } from "../types";

/**
 * Product card v2 (BRIEF §8.3, look per DECISIONS D-012): white card on the blush
 * ground, pill badges (NEW / discount / best seller), wishlist, swatches, quick add.
 * Adding never navigates — a quiet toast and the cart badge update (§7.1).
 */
export function ProductCard({ data }: { data: ProductCardData }) {
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const addItem = useCartStore((s) => s.addItem);
  const wishlisted = useWishlistStore((s) =>
    s.productIds.includes(data.product.id),
  );
  const toggleWishlist = useWishlistStore((s) => s.toggle);

  const { product, price, isFromPrice, isNew } = data;
  const name = pickLocalized(locale, product.nameEn, product.nameAr);
  const brandName = pickLocalized(
    locale,
    product.brand.nameEn,
    product.brand.nameAr,
  );
  const image = product.images[0]
    ? publicImageUrlClient("product-images", product.images[0].path)
    : null;
  const defaultVariant =
    product.variants.find((v) => v.isDefault && v.stockQty > 0) ??
    product.variants.find((v) => v.stockQty > 0);
  const totalStock = product.variants.reduce((s, v) => s + v.stockQty, 0);
  const shadeVariants = product.variants.filter((v) => v.shadeHex);

  function quickAdd() {
    if (!defaultVariant) return;
    addItem({
      variantId: defaultVariant.id,
      productSlug: product.slug,
      nameEn: product.nameEn,
      nameAr: product.nameAr,
      brandName: product.brand.nameEn,
      variantLabelEn: defaultVariant.labelEn,
      variantLabelAr: defaultVariant.labelAr,
      imagePath: product.images[0]?.path ?? null,
      unitPriceEgp: price.finalEgp,
    });
    toast(t("product.addedToCart"), { description: name });
  }

  return (
    <article className="group relative flex h-full flex-col rounded-2xl bg-card p-2.5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg">
      <div className="relative">
        <Link href={`/p/${product.slug}`} tabIndex={-1} aria-hidden="true">
          <ProductImage
            src={image}
            alt={name}
            zoom
            className="rounded-xl bg-muted"
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          />
        </Link>

        <div className="absolute start-2 top-2 flex flex-col items-start gap-1">
          {price.discountPercent != null && (
            <span className="rounded-full bg-magenta px-2.5 py-1 text-xs font-bold text-magenta-foreground shadow-sm">
              <span className="price">
                {t("product.discountBadge", {
                  percent: price.discountPercent,
                })}
              </span>
            </span>
          )}
          {isNew && price.discountPercent == null && (
            <span className="rounded-full bg-plum px-2.5 py-1 text-xs font-bold text-background shadow-sm">
              {t("home.newBadge")}
            </span>
          )}
          {product.bestSeller && (
            <span className="rounded-full bg-card px-2.5 py-1 text-xs font-semibold text-foreground shadow-sm">
              {t("common.bestSeller")}
            </span>
          )}
        </div>
        {totalStock === 0 && (
          <span className="absolute start-2 bottom-2 rounded-full bg-foreground/80 px-2.5 py-1 text-xs font-medium text-background">
            {t("common.outOfStock")}
          </span>
        )}

        <button
          type="button"
          aria-label={
            wishlisted
              ? t("product.removeFromWishlist")
              : t("product.addToWishlist")
          }
          aria-pressed={wishlisted}
          onClick={() => toggleWishlist(product.id)}
          className="absolute end-2 top-2 flex h-10 w-10 items-center justify-center rounded-full bg-card/95 text-foreground shadow-sm transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-ring"
        >
          <Heart
            size={18}
            weight={wishlisted ? "fill" : "regular"}
            className={wishlisted ? "text-magenta" : undefined}
            aria-hidden="true"
          />
        </button>
      </div>

      <div className="flex flex-1 flex-col gap-1 px-1.5 pt-3 pb-1">
        <p className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
          {brandName}
        </p>
        <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-snug">
          <Link
            href={`/p/${product.slug}`}
            className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-2 focus-visible:outline-ring"
          >
            {name}
          </Link>
        </h3>
        <div className="mt-auto flex items-end justify-between gap-2 pt-1">
          <Price
            finalEgp={price.finalEgp}
            compareAtEgp={price.compareAtEgp}
            isFromPrice={isFromPrice}
            className="text-base"
          />
          {shadeVariants.length > 1 && (
            <div className="flex items-center gap-0.5" aria-hidden="true">
              {shadeVariants.slice(0, 4).map((v) => (
                <span
                  key={v.id}
                  className="h-4 w-4 rounded-full border-2 border-card shadow-sm"
                  style={{ backgroundColor: v.shadeHex ?? undefined }}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {defaultVariant && (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={quickAdd}
          className="relative z-10 mt-2 w-full gap-1.5 transition-all group-hover:bg-primary group-hover:text-primary-foreground active:scale-[0.98]"
        >
          <ShoppingBagOpen size={16} aria-hidden="true" />
          {t("product.addToCart")}
        </Button>
      )}
    </article>
  );
}

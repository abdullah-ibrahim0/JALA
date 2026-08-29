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
 * Product card (BRIEF §8.3): brand, name, price + honest strikethrough, discount
 * badge, variant hints, wishlist heart, quick add. Adding never navigates — a quiet
 * toast and the cart badge update (§7.1).
 */
export function ProductCard({ data }: { data: ProductCardData }) {
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const addItem = useCartStore((s) => s.addItem);
  const wishlisted = useWishlistStore((s) =>
    s.productIds.includes(data.product.id),
  );
  const toggleWishlist = useWishlistStore((s) => s.toggle);

  const { product, price, isFromPrice } = data;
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
    <article className="group relative flex flex-col gap-2">
      <div className="relative">
        <Link href={`/p/${product.slug}`} tabIndex={-1} aria-hidden="true">
          <ProductImage
            src={image}
            alt={name}
            zoom
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          />
        </Link>

        {price.discountPercent != null && (
          <span className="absolute start-2 top-2 rounded-md bg-primary px-1.5 py-0.5 text-xs font-bold text-primary-foreground">
            <span className="price">
              {t("product.discountBadge", { percent: price.discountPercent })}
            </span>
          </span>
        )}
        {totalStock === 0 && (
          <span className="absolute start-2 bottom-2 rounded-md bg-foreground/80 px-1.5 py-0.5 text-xs font-medium text-background">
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
          className="absolute end-2 top-2 flex h-9 w-9 items-center justify-center rounded-full bg-background/90 text-foreground shadow-sm transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-ring"
        >
          <Heart
            size={18}
            weight={wishlisted ? "fill" : "regular"}
            className={wishlisted ? "text-primary" : undefined}
            aria-hidden="true"
          />
        </button>
      </div>

      <div className="flex flex-col gap-0.5 px-0.5">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {/* Brand names are Latin marks — no uppercase problem in Arabic (§13.4) */}
          {brandName}
        </p>
        <h3 className="line-clamp-2 text-sm font-medium leading-snug">
          <Link
            href={`/p/${product.slug}`}
            className="after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-ring"
          >
            {name}
          </Link>
        </h3>
        <Price
          finalEgp={price.finalEgp}
          compareAtEgp={price.compareAtEgp}
          isFromPrice={isFromPrice}
          className="text-base"
        />
        {shadeVariants.length > 1 && (
          <div className="mt-1 flex items-center gap-1" aria-hidden="true">
            {shadeVariants.slice(0, 5).map((v) => (
              <span
                key={v.id}
                className="h-3.5 w-3.5 rounded-full border border-border"
                style={{ backgroundColor: v.shadeHex ?? undefined }}
              />
            ))}
          </div>
        )}
      </div>

      {defaultVariant && (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={quickAdd}
          className="relative z-10 mt-auto w-full gap-1.5 transition-transform active:scale-[0.98]"
        >
          <ShoppingBagOpen size={16} aria-hidden="true" />
          {t("product.addToCart")}
        </Button>
      )}
    </article>
  );
}

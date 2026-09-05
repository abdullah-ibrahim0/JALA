"use client";

import {
  ChatCircleDots,
  Heart,
  Minus,
  Money,
  Plus,
  SealCheck,
  ShoppingBagOpen,
  Truck,
} from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { publicImageUrlClient } from "@/features/catalog/api/images";
import { useCartStore } from "@/features/cart/store";
import { useCartUiStore } from "@/features/cart/ui-store";
import { useWishlistStore } from "@/features/cart/wishlist-store";
import { Link, useRouter } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { formatPrice } from "@/shared/lib/format";
import { pickLocalized } from "@/shared/lib/localized";
import { displayBrandName } from "../house-brand";
import { whatsappLink } from "@/shared/lib/phone";
import { computeEffectivePrice } from "@/shared/lib/pricing";
import { Price } from "@/shared/ui/storefront/price";
import { ProductImage } from "@/shared/ui/storefront/product-image";
import { cn } from "@/lib/utils";
import type { Product, Promotion } from "../types";

const LOW_STOCK_AT = 5;
const MAX_QTY = 20;

/**
 * Product detail v2 (BRIEF §8.4, look per DECISIONS D-012/D-013): gallery with
 * thumbnails and hover zoom, sticky buy panel on desktop, honest stock state, variant
 * chips (out-of-stock disabled, never hidden), quantity, plum add-to-cart, WhatsApp
 * consultation path, trust strip, delivery estimate by governorate, progressive
 * disclosure for details / how-to-use / ingredients.
 */
export function ProductDetail({
  product,
  promotions,
  whatsappNumber,
  freeShippingThresholdEgp,
}: {
  product: Product;
  promotions: Promotion[];
  whatsappNumber: string | null;
  freeShippingThresholdEgp: number | null;
}) {
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const addItem = useCartStore((s) => s.addItem);
  const openDrawer = useCartUiStore((s) => s.openDrawer);
  const wishlisted = useWishlistStore((s) => s.productIds.includes(product.id));
  const toggleWishlist = useWishlistStore((s) => s.toggle);
  const router = useRouter();

  const inStockDefault =
    product.variants.find((v) => v.isDefault && v.stockQty > 0) ??
    product.variants.find((v) => v.stockQty > 0) ??
    product.variants[0];
  const [selectedId, setSelectedId] = useState(inStockDefault?.id);
  const [activeImage, setActiveImage] = useState(0);
  const [quantity, setQuantity] = useState(1);

  const selected = product.variants.find((v) => v.id === selectedId);
  const priceable = useMemo(
    () => ({
      id: product.id,
      brandId: product.brandId,
      categoryId: product.categoryId,
    }),
    [product.id, product.brandId, product.categoryId],
  );
  const price = useMemo(
    () =>
      selected ? computeEffectivePrice(selected, priceable, promotions) : null,
    [selected, priceable, promotions],
  );

  const name = pickLocalized(locale, product.nameEn, product.nameAr);
  // null for the import's un-branded bucket — the PDP then shows no brand link.
  const brandName = displayBrandName(
    product.brand.slug,
    pickLocalized(locale, product.brand.nameEn, product.brand.nameAr),
  );
  const shortDesc = pickLocalized(
    locale,
    product.shortDescEn ?? "",
    product.shortDescAr,
  );

  // Variant-scoped image wins when the selected variant has one (§6.1).
  const images = product.images;
  const variantImageIndex = images.findIndex(
    (img) => img.variantId === selectedId,
  );
  const shownIndex = variantImageIndex >= 0 ? variantImageIndex : activeImage;
  const shown = images[shownIndex] ?? null;

  const hasOptions = product.variants.length > 1;
  const stock = selected?.stockQty ?? 0;

  const disclosures = [
    {
      key: "details",
      title: t("product.details"),
      body: pickLocalized(locale, product.longDescEn ?? "", product.longDescAr),
    },
    {
      key: "howToUse",
      title: t("product.howToUse"),
      body: pickLocalized(locale, product.howToUseEn ?? "", product.howToUseAr),
    },
    {
      key: "ingredients",
      title: t("product.ingredients"),
      body: pickLocalized(
        locale,
        product.ingredientsEn ?? "",
        product.ingredientsAr,
      ),
    },
  ].filter((d) => d.body.trim().length > 0);

  function addToCart(): boolean {
    if (!selected || stock === 0 || !price) return false;
    addItem(
      {
        variantId: selected.id,
        productSlug: product.slug,
        nameEn: product.nameEn,
        nameAr: product.nameAr,
        brandName:
          displayBrandName(product.brand.slug, product.brand.nameEn) ?? "",
        variantLabelEn: selected.labelEn,
        variantLabelAr: selected.labelAr,
        imagePath: shown?.path ?? product.images[0]?.path ?? null,
        unitPriceEgp: price.finalEgp,
      },
      quantity,
    );
    return true;
  }

  function handleAddToCart() {
    if (addToCart()) openDrawer();
  }

  // Fast checkout (owner request): add, then go straight to the one-page checkout.
  function buyNow() {
    if (addToCart()) router.push("/checkout");
  }

  const consultHref = whatsappNumber
    ? whatsappLink(
        whatsappNumber,
        `${t("consultation.stickyProduct")}: ${product.nameEn}`,
      )
    : null;

  const trust = [
    { icon: SealCheck, label: t("product.trustAuthentic") },
    { icon: Money, label: t("product.trustCod") },
    ...(freeShippingThresholdEgp != null
      ? [
          {
            icon: Truck,
            label: t("product.trustShipping", {
              amount: formatPrice(freeShippingThresholdEgp),
            }),
          },
        ]
      : []),
    { icon: ChatCircleDots, label: t("product.trustConsult") },
  ];

  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-6 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12 lg:py-10">
      {/* Gallery */}
      <div className="flex min-w-0 flex-col gap-3 lg:flex-row-reverse lg:items-start">
        <div className="group flex-1">
          <ProductImage
            src={
              shown ? publicImageUrlClient("product-images", shown.path) : null
            }
            alt={pickLocalized(locale, shown?.altEn ?? name, shown?.altAr)}
            sizes="(max-width: 1024px) 100vw, 55vw"
            priority
            zoom
            className="rounded-3xl bg-card shadow-sm"
          />
        </div>
        {images.length > 1 && (
          <div
            className="flex gap-2 overflow-x-auto pb-1 lg:w-20 lg:flex-col lg:overflow-visible"
            role="tablist"
            aria-label={t("product.gallery", {
              current: shownIndex + 1,
              total: images.length,
            })}
          >
            {images.map((img, i) => (
              <button
                key={img.path}
                type="button"
                role="tab"
                aria-selected={shownIndex === i}
                aria-label={t("product.gallery", {
                  current: i + 1,
                  total: images.length,
                })}
                onClick={() => setActiveImage(i)}
                className={cn(
                  "w-16 shrink-0 overflow-hidden rounded-xl border-2 transition-colors lg:w-full",
                  shownIndex === i
                    ? "border-plum"
                    : "border-transparent hover:border-border",
                )}
              >
                <ProductImage
                  src={publicImageUrlClient("product-images", img.path)}
                  alt=""
                  sizes="80px"
                  className="rounded-none"
                />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Buy panel */}
      <div className="flex min-w-0 flex-col gap-5 lg:sticky lg:top-32 lg:self-start">
        <div>
          {brandName && (
            <Link
              href={`/b/${product.brand.slug}`}
              className="text-xs font-bold tracking-wider text-magenta uppercase hover:underline"
            >
              {brandName}
            </Link>
          )}
          <h1 className="font-display mt-1.5 text-3xl leading-tight sm:text-4xl">
            {name}
          </h1>
        </div>

        {price && (
          <div className="flex flex-wrap items-center gap-3">
            <Price
              finalEgp={price.finalEgp}
              compareAtEgp={price.compareAtEgp}
              className="text-3xl"
            />
            {price.discountPercent != null && (
              <span className="rounded-full bg-magenta px-2.5 py-1 text-sm font-bold text-magenta-foreground">
                <span className="price">
                  {t("product.discountBadge", {
                    percent: price.discountPercent,
                  })}
                </span>
              </span>
            )}
            <span
              className={cn(
                "text-sm font-medium",
                stock === 0
                  ? "text-muted-foreground"
                  : stock <= LOW_STOCK_AT
                    ? "text-warning"
                    : "text-success",
              )}
            >
              {stock === 0
                ? t("common.outOfStock")
                : stock <= LOW_STOCK_AT
                  ? t("product.lowStock", { count: stock })
                  : t("product.inStock")}
            </span>
          </div>
        )}

        {shortDesc && (
          <p className="text-base text-muted-foreground">{shortDesc}</p>
        )}

        {/* Variant chips — out-of-stock disabled, never hidden (§8.3) */}
        {hasOptions && (
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">
              {t("product.chooseVariant")}
            </legend>
            <div className="flex flex-wrap gap-2">
              {product.variants.map((variant) => {
                const isSelected = variant.id === selectedId;
                const out = variant.stockQty === 0;
                return (
                  <button
                    key={variant.id}
                    type="button"
                    disabled={out}
                    aria-pressed={isSelected}
                    onClick={() => {
                      setSelectedId(variant.id);
                      setQuantity(1);
                    }}
                    className={cn(
                      "flex min-h-11 items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                      isSelected
                        ? "border-plum bg-plum text-card"
                        : "border-border bg-card hover:border-plum",
                      out && "cursor-not-allowed opacity-45",
                    )}
                  >
                    {variant.shadeHex && (
                      <span
                        aria-hidden="true"
                        className="h-4 w-4 rounded-full border border-border"
                        style={{ backgroundColor: variant.shadeHex }}
                      />
                    )}
                    {pickLocalized(locale, variant.labelEn, variant.labelAr)}
                    {out && (
                      <span className="text-xs font-normal">
                        {t("common.outOfStock")}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}

        {/* Quantity + add to cart */}
        <div className="flex flex-col gap-3 sm:flex-row">
          <div
            className="flex h-12 items-center rounded-full border border-border bg-card"
            role="group"
            aria-label={t("product.quantity")}
          >
            <button
              type="button"
              aria-label="−"
              disabled={quantity <= 1}
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="flex h-12 w-12 items-center justify-center rounded-full text-foreground transition-colors hover:text-magenta disabled:opacity-40"
            >
              <Minus size={16} aria-hidden="true" />
            </button>
            <span className="price min-w-8 text-center font-semibold">
              {quantity}
            </span>
            <button
              type="button"
              aria-label="+"
              disabled={quantity >= Math.min(MAX_QTY, stock)}
              onClick={() =>
                setQuantity((q) => Math.min(MAX_QTY, stock, q + 1))
              }
              className="flex h-12 w-12 items-center justify-center rounded-full text-foreground transition-colors hover:text-magenta disabled:opacity-40"
            >
              <Plus size={16} aria-hidden="true" />
            </button>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="lg"
            onClick={handleAddToCart}
            disabled={!selected || stock === 0}
            className="h-12 flex-1 gap-2 text-base active:scale-[0.99]"
          >
            <ShoppingBagOpen size={20} aria-hidden="true" />
            {stock === 0 ? t("common.backSoon") : t("product.addToCart")}
          </Button>
        </div>
        <div className="flex gap-3">
          <Button
            type="button"
            size="lg"
            onClick={buyNow}
            disabled={!selected || stock === 0}
            className="h-12 flex-1 text-base active:scale-[0.99]"
          >
            {t("product.buyNow")}
          </Button>
          <Button
            type="button"
            size="lg"
            variant="secondary"
            aria-pressed={wishlisted}
            aria-label={
              wishlisted
                ? t("product.removeFromWishlist")
                : t("product.addToWishlist")
            }
            onClick={() => toggleWishlist(product.id)}
            className="h-12 w-12 shrink-0 p-0 active:scale-[0.97]"
          >
            <Heart
              size={20}
              weight={wishlisted ? "fill" : "regular"}
              className={wishlisted ? "text-magenta" : undefined}
              aria-hidden="true"
            />
          </Button>
        </div>

        {consultHref && (
          <Button
            asChild
            variant="secondary"
            size="lg"
            className="h-auto min-h-12 gap-2 py-3 text-center whitespace-normal"
          >
            <a href={consultHref} target="_blank" rel="noopener noreferrer">
              <ChatCircleDots size={20} aria-hidden="true" />
              {t("product.askAboutProduct")}
            </a>
          </Button>
        )}

        {/* Trust strip */}
        <ul className="grid grid-cols-2 gap-2">
          {trust.map(({ icon: Icon, label }) => (
            <li
              key={label}
              className="flex items-center gap-2.5 rounded-xl bg-surface-blush px-3 py-2.5 text-sm font-medium"
            >
              <Icon
                size={22}
                weight="duotone"
                className="shrink-0 text-magenta"
                aria-hidden="true"
              />
              <span className="leading-tight">{label}</span>
            </li>
          ))}
        </ul>

        {disclosures.length > 0 && (
          <Accordion type="single" collapsible className="w-full">
            {disclosures.map((d) => (
              <AccordionItem key={d.key} value={d.key}>
                <AccordionTrigger className="text-start text-base font-semibold">
                  {d.title}
                </AccordionTrigger>
                <AccordionContent className="whitespace-pre-line text-muted-foreground">
                  {d.body}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        )}
      </div>
    </div>
  );
}

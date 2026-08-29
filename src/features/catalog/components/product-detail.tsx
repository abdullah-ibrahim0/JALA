"use client";

import { ChatCircleDots, ShoppingBagOpen } from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { publicImageUrlClient } from "@/features/catalog/api/images";
import { useCartStore } from "@/features/cart/store";
import type { Locale } from "@/i18n/routing";
import { formatPrice } from "@/shared/lib/format";
import { pickLocalized } from "@/shared/lib/localized";
import { whatsappLink } from "@/shared/lib/phone";
import { computeEffectivePrice } from "@/shared/lib/pricing";
import { Price } from "@/shared/ui/storefront/price";
import { ProductImage } from "@/shared/ui/storefront/product-image";
import { cn } from "@/lib/utils";
import type { Product, Promotion, ShippingZone } from "../types";

/**
 * PDP interaction (BRIEF §8.4): variant selection swaps image and price without a
 * reload; out-of-stock variants show disabled, not hidden; ingredients/how-to-use in
 * progressive disclosure; shipping estimate by governorate; consultation path.
 */
export function ProductDetail({
  product,
  promotions,
  zones,
  whatsappNumber,
}: {
  product: Product;
  promotions: Promotion[];
  zones: ShippingZone[];
  whatsappNumber: string | null;
}) {
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const addItem = useCartStore((s) => s.addItem);

  const inStockDefault =
    product.variants.find((v) => v.isDefault && v.stockQty > 0) ??
    product.variants.find((v) => v.stockQty > 0) ??
    product.variants[0];
  const [selectedId, setSelectedId] = useState(inStockDefault?.id);
  const [zoneId, setZoneId] = useState<string | null>(null);
  const [activeImage, setActiveImage] = useState(0);

  const selected = product.variants.find((v) => v.id === selectedId);
  const priceable = {
    id: product.id,
    brandId: product.brandId,
    categoryId: product.categoryId,
  };
  const price = useMemo(
    () =>
      selected ? computeEffectivePrice(selected, priceable, promotions) : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps -- priceable is derived from stable product fields
    [selected?.id, promotions],
  );

  const name = pickLocalized(locale, product.nameEn, product.nameAr);
  const brandName = pickLocalized(
    locale,
    product.brand.nameEn,
    product.brand.nameAr,
  );

  // Variant-scoped image wins when the selected variant has one (§6.1).
  const images = product.images.length > 0 ? product.images : [];
  const variantImageIndex = images.findIndex(
    (img) => img.variantId === selectedId,
  );
  const shownIndex = variantImageIndex >= 0 ? variantImageIndex : activeImage;
  const shown = images[shownIndex] ?? null;

  const zone = zones.find((z) => z.id === zoneId);
  const hasOptions = product.variants.length > 1;

  const disclosures = [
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

  function addToCart() {
    if (!selected || selected.stockQty === 0 || !price) return;
    addItem({
      variantId: selected.id,
      productSlug: product.slug,
      nameEn: product.nameEn,
      nameAr: product.nameAr,
      brandName: product.brand.nameEn,
      variantLabelEn: selected.labelEn,
      variantLabelAr: selected.labelAr,
      imagePath: shown?.path ?? product.images[0]?.path ?? null,
      unitPriceEgp: price.finalEgp,
    });
    toast(t("product.addedToCart"), { description: name });
  }

  const consultHref = whatsappNumber
    ? whatsappLink(
        whatsappNumber,
        `${t("consultation.stickyProduct")}: ${product.nameEn}`,
      )
    : null;

  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 lg:grid-cols-2">
      {/* Gallery */}
      <div className="flex flex-col gap-3">
        <ProductImage
          src={
            shown ? publicImageUrlClient("product-images", shown.path) : null
          }
          alt={pickLocalized(locale, shown?.altEn ?? name, shown?.altAr)}
          sizes="(max-width: 1024px) 100vw, 50vw"
          priority
        />
        {images.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {images.map((img, i) => (
              <button
                key={img.path}
                type="button"
                onClick={() => setActiveImage(i)}
                aria-label={`${name} ${i + 1}`}
                aria-current={shownIndex === i}
                className={cn(
                  "w-16 shrink-0 overflow-hidden rounded-md border-2 transition-colors",
                  shownIndex === i ? "border-magenta" : "border-transparent",
                )}
              >
                <ProductImage
                  src={publicImageUrlClient("product-images", img.path)}
                  alt=""
                  sizes="64px"
                  className="rounded-none"
                />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Info */}
      <div className="flex flex-col gap-4">
        <div>
          <p className="text-sm font-medium text-muted-foreground">
            {brandName}
          </p>
          <h1 className="font-display mt-1 text-3xl font-semibold leading-tight">
            {name}
          </h1>
        </div>

        {price && (
          <div className="flex items-center gap-3">
            <Price
              finalEgp={price.finalEgp}
              compareAtEgp={price.compareAtEgp}
              className="text-2xl"
            />
            {price.discountPercent != null && (
              <span className="rounded-full bg-magenta px-2.5 py-0.5 text-sm font-bold text-magenta-foreground">
                <span className="price">
                  {t("product.discountBadge", {
                    percent: price.discountPercent,
                  })}
                </span>
              </span>
            )}
          </div>
        )}

        {pickLocalized(
          locale,
          product.shortDescEn ?? "",
          product.shortDescAr,
        ) && (
          <p className="text-muted-foreground">
            {pickLocalized(
              locale,
              product.shortDescEn ?? "",
              product.shortDescAr,
            )}
          </p>
        )}

        {/* Variant chips — out-of-stock disabled, never hidden (§8.3) */}
        {hasOptions && (
          <fieldset>
            <legend className="mb-2 text-sm font-medium">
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
                    onClick={() => setSelectedId(variant.id)}
                    className={cn(
                      "flex min-h-11 items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                      isSelected
                        ? "border-magenta bg-primary text-primary-foreground"
                        : "border-border bg-card hover:border-magenta",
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

        <Button
          type="button"
          size="lg"
          onClick={addToCart}
          disabled={!selected || selected.stockQty === 0}
          className="w-full gap-2 text-base sm:w-auto sm:px-10"
        >
          <ShoppingBagOpen size={20} aria-hidden="true" />
          {selected && selected.stockQty === 0
            ? t("common.backSoon")
            : t("product.addToCart")}
        </Button>

        {/* Shipping estimate by governorate (§8.4) */}
        <div className="rounded-xl border border-border p-4">
          <label className="mb-2 block text-sm font-medium" htmlFor="pdp-zone">
            {t("product.selectGovernorate")}
          </label>
          <Select value={zoneId ?? undefined} onValueChange={setZoneId}>
            <SelectTrigger id="pdp-zone" className="w-full">
              <SelectValue placeholder={t("checkout.governoratePlaceholder")} />
            </SelectTrigger>
            <SelectContent>
              {zones.map((z) => (
                <SelectItem key={z.id} value={z.id}>
                  {pickLocalized(locale, z.nameEn, z.nameAr)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {zone && (
            <p className="mt-2 text-sm text-muted-foreground">
              {t("product.shippingEstimate", {
                governorate: pickLocalized(locale, zone.nameEn, zone.nameAr),
                days: `${zone.etaDaysMin}–${zone.etaDaysMax}`,
                fee: formatPrice(zone.feeEgp),
              })}
            </p>
          )}
        </div>

        {/* Consultation path (§8.4, §10) */}
        {consultHref && (
          <a
            href={consultHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 rounded-xl bg-surface-blush px-4 py-3 text-sm font-medium text-foreground transition-colors hover:text-magenta"
          >
            <ChatCircleDots
              size={20}
              className="text-magenta"
              aria-hidden="true"
            />
            {t("product.askAboutProduct")}
          </a>
        )}

        {disclosures.length > 0 && (
          <Accordion type="single" collapsible className="w-full">
            {disclosures.map((d) => (
              <AccordionItem key={d.key} value={d.key}>
                <AccordionTrigger className="text-start">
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

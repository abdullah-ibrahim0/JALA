"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { ShippingZone } from "@/features/catalog/types";
import { useCartStore, useCartSubtotal } from "@/features/cart/store";
import { useRouter } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { formatPrice } from "@/shared/lib/format";
import { pickLocalized } from "@/shared/lib/localized";
import { normalizeEgyptianMobile } from "@/shared/lib/phone";
import { computeShipping } from "@/shared/lib/pricing";
import { Price } from "@/shared/ui/storefront/price";
import { createOrder, OrderError } from "../api/orders";

/**
 * Guest checkout — ONE page, SIX fields, that's the ceiling (BRIEF §7.2).
 * No email, no account, no wizard. Errors sit next to their fields.
 */
export function CheckoutForm({
  zones,
  freeShippingThresholdEgp,
  codFeeEgp,
}: {
  zones: ShippingZone[];
  freeShippingThresholdEgp: number | null;
  codFeeEgp: number;
}) {
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const router = useRouter();
  const { items, clear } = useCartStore();
  const subtotal = useCartSubtotal();
  const [submitting, setSubmitting] = useState(false);

  const schema = z.object({
    customerName: z.string().trim().min(2, t("checkout.nameRequired")),
    phone: z.string().refine((v) => normalizeEgyptianMobile(v) !== null, {
      message: t("checkout.phoneInvalid"),
    }),
    isWhatsapp: z.boolean(),
    governorateId: z.string().min(1, t("checkout.governorateRequired")),
    area: z.string().trim(),
    address: z.string().trim().min(5, t("checkout.addressRequired")),
    note: z.string().trim(),
    paymentMethod: z.enum(["cod", "instapay"]),
  });
  type FormValues = z.infer<typeof schema>;

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      customerName: "",
      phone: "",
      isWhatsapp: true,
      governorateId: "",
      area: "",
      address: "",
      note: "",
      paymentMethod: "cod",
    },
    mode: "onBlur",
  });

  const zoneId = form.watch("governorateId");
  const method = form.watch("paymentMethod");
  const zone = zones.find((z) => z.id === zoneId);

  const shipping = zone
    ? computeShipping(subtotal, zone.feeEgp, freeShippingThresholdEgp)
    : null;
  const codFee =
    method === "cod" && zone ? Math.max(zone.codFeeEgp, codFeeEgp) : 0;
  const total = subtotal + (shipping ?? 0) + codFee;

  async function onSubmit(values: FormValues) {
    if (items.length === 0) return;
    setSubmitting(true);
    try {
      const result = await createOrder({
        customerName: values.customerName,
        phone: normalizeEgyptianMobile(values.phone) ?? values.phone,
        isWhatsapp: values.isWhatsapp,
        governorateId: values.governorateId,
        area: values.area || null,
        address: values.address,
        note: values.note || null,
        paymentMethod: values.paymentMethod,
        items: items.map((i) => ({
          variantId: i.variantId,
          quantity: i.quantity,
        })),
      });
      clear();
      toast.success(t("checkout.orderPlaced"), {
        description: result.order_number,
      });
      router.push(`/order/${result.access_token}`);
    } catch (error) {
      const code = error instanceof OrderError ? error.code : "unknown";
      const message =
        code === "invalid_phone"
          ? t("checkout.phoneInvalid")
          : code === "network"
            ? t("errors.network")
            : t("errors.generic");
      toast.error(message);
      setSubmitting(false);
    }
  }

  const errors = form.formState.errors;

  return (
    <form
      onSubmit={form.handleSubmit(onSubmit)}
      noValidate
      className="flex flex-col gap-5"
    >
      {/* 1 — Full name (one field, not first+last) */}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="co-name">{t("checkout.fullName")}</Label>
        <Input
          id="co-name"
          autoComplete="name"
          aria-invalid={!!errors.customerName}
          aria-describedby={errors.customerName ? "co-name-err" : undefined}
          {...form.register("customerName")}
        />
        {errors.customerName && (
          <p id="co-name-err" className="text-sm text-destructive">
            {errors.customerName.message}
          </p>
        )}
      </div>

      {/* 2 — Phone (LTR always, numeric keyboard, paste-tolerant) */}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="co-phone">{t("checkout.phone")}</Label>
        <Input
          id="co-phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="01X XXXX XXXX"
          aria-invalid={!!errors.phone}
          aria-describedby={errors.phone ? "co-phone-err" : "co-phone-hint"}
          {...form.register("phone")}
        />
        {errors.phone ? (
          <p id="co-phone-err" className="text-sm text-destructive">
            {errors.phone.message}
          </p>
        ) : (
          <p id="co-phone-hint" className="text-sm text-muted-foreground">
            {t("checkout.phoneHint")}
          </p>
        )}
        <label className="flex items-center gap-2 text-sm">
          <Checkbox
            checked={form.watch("isWhatsapp")}
            onCheckedChange={(v) => form.setValue("isWhatsapp", v === true)}
          />
          {t("checkout.isWhatsapp")}
        </label>
      </div>

      {/* 3 — Governorate: selecting it shows the fee immediately */}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="co-gov">{t("checkout.governorate")}</Label>
        <Select
          value={zoneId || undefined}
          onValueChange={(v) =>
            form.setValue("governorateId", v, { shouldValidate: true })
          }
        >
          <SelectTrigger
            id="co-gov"
            aria-invalid={!!errors.governorateId}
            className="w-full"
          >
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
        {errors.governorateId && (
          <p className="text-sm text-destructive">
            {errors.governorateId.message}
          </p>
        )}
        {zone && (
          <p className="text-sm text-muted-foreground">
            {t("checkout.shippingTo", {
              governorate: pickLocalized(locale, zone.nameEn, zone.nameAr),
            })}
            {" — "}
            <span className="price">
              {shipping === 0
                ? t("cart.freeShippingReached")
                : formatPrice(zone.feeEgp)}
            </span>
            {" · "}
            {t("checkout.eta", {
              days: `${zone.etaDaysMin}–${zone.etaDaysMax}`,
            })}
          </p>
        )}
      </div>

      {/* 4 — Area */}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="co-area">{t("checkout.area")}</Label>
        <Input
          id="co-area"
          autoComplete="address-level2"
          {...form.register("area")}
        />
      </div>

      {/* 5 — Address: ONE freeform textarea (§7.2 — Egyptian addresses don't fit fields) */}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="co-address">{t("checkout.address")}</Label>
        <Textarea
          id="co-address"
          rows={3}
          autoComplete="street-address"
          aria-invalid={!!errors.address}
          aria-describedby={
            errors.address ? "co-address-err" : "co-address-hint"
          }
          {...form.register("address")}
        />
        {errors.address ? (
          <p id="co-address-err" className="text-sm text-destructive">
            {errors.address.message}
          </p>
        ) : (
          <p id="co-address-hint" className="text-sm text-muted-foreground">
            {t("checkout.addressHint")}
          </p>
        )}
      </div>

      {/* Optional note */}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="co-note">{t("checkout.orderNote")}</Label>
        <Textarea id="co-note" rows={2} {...form.register("note")} />
      </div>

      {/* 6 — Payment method */}
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">
          {t("checkout.paymentMethod")}
        </legend>
        <RadioGroup
          value={method}
          onValueChange={(v) =>
            form.setValue("paymentMethod", v as FormValues["paymentMethod"])
          }
          className="gap-2"
        >
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border p-4 transition-colors has-[[data-state=checked]]:border-magenta has-[[data-state=checked]]:bg-surface-blush">
            <RadioGroupItem value="cod" id="pm-cod" className="mt-0.5" />
            <span>
              <span className="block font-medium">{t("checkout.cod")}</span>
              <span className="block text-sm text-muted-foreground">
                {t("checkout.codHint")}
                {codFee > 0 && method === "cod" && (
                  <>
                    {" · "}
                    <span className="price">
                      {t("checkout.codFee", { fee: formatPrice(codFee) })}
                    </span>
                  </>
                )}
              </span>
            </span>
          </label>
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border p-4 transition-colors has-[[data-state=checked]]:border-magenta has-[[data-state=checked]]:bg-surface-blush">
            <RadioGroupItem value="instapay" id="pm-ip" className="mt-0.5" />
            <span>
              <span className="block font-medium">
                {t("checkout.instapay")}
              </span>
              <span className="block text-sm text-muted-foreground">
                {t("checkout.instapayHint")}
              </span>
            </span>
          </label>
        </RadioGroup>
      </fieldset>

      {/* Summary */}
      <div className="flex flex-col gap-2 rounded-xl bg-surface-blush p-4 text-sm">
        <div className="flex justify-between">
          <span>
            {t("cart.subtotal")}
            {" · "}
            {t("checkout.itemsSummary", {
              count: items.reduce((s, i) => s + i.quantity, 0),
            })}
          </span>
          <Price finalEgp={subtotal} />
        </div>
        <div className="flex justify-between text-muted-foreground">
          <span>{t("cart.shipping")}</span>
          <span className="price">
            {shipping == null
              ? t("cart.shippingAtCheckout")
              : shipping === 0
                ? formatPrice(0)
                : formatPrice(shipping)}
          </span>
        </div>
        {codFee > 0 && (
          <div className="flex justify-between text-muted-foreground">
            <span>{t("checkout.cod")}</span>
            <span className="price">{formatPrice(codFee)}</span>
          </div>
        )}
        <div className="mt-1 flex justify-between border-t border-border pt-2 text-base font-semibold">
          <span>{t("cart.total")}</span>
          <Price finalEgp={total} />
        </div>
      </div>

      <Button
        type="submit"
        size="lg"
        disabled={submitting || items.length === 0}
        className="w-full text-base"
      >
        {submitting ? t("checkout.placingOrder") : t("checkout.placeOrder")}
      </Button>
    </form>
  );
}

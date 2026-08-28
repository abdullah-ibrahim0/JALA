"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { normalizeEgyptianMobile } from "@/shared/lib/phone";
import { submitConsultationRequest } from "../api/consultation";

/** Free consultation form (BRIEF §10): name, phone, concern, preferred contact. */
export function ConsultationForm() {
  const t = useTranslations("consultation");
  const tErr = useTranslations("errors");
  const tCheckout = useTranslations("checkout");
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);

  const schema = z.object({
    name: z.string().trim().min(2, tCheckout("nameRequired")),
    phone: z.string().refine((v) => normalizeEgyptianMobile(v) !== null, {
      message: tCheckout("phoneInvalid"),
    }),
    concern: z.string().trim().min(3),
    preferredContact: z.enum(["whatsapp", "call"]),
  });
  type FormValues = z.infer<typeof schema>;

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      phone: "",
      concern: "",
      preferredContact: "whatsapp",
    },
    mode: "onBlur",
  });

  async function onSubmit(values: FormValues) {
    setSending(true);
    try {
      await submitConsultationRequest({
        name: values.name,
        phone: normalizeEgyptianMobile(values.phone) ?? values.phone,
        concern: values.concern,
        preferredContact: values.preferredContact,
      });
      setSent(true);
    } catch {
      toast.error(tErr("generic"));
      setSending(false);
    }
  }

  if (sent) {
    return (
      <div className="rounded-xl border border-success/40 bg-success/5 p-6 text-center font-medium text-success">
        {t("sent")}
      </div>
    );
  }

  const errors = form.formState.errors;

  return (
    <form
      onSubmit={form.handleSubmit(onSubmit)}
      noValidate
      className="flex flex-col gap-4"
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="cf-name">{t("name")}</Label>
        <Input
          id="cf-name"
          autoComplete="name"
          aria-invalid={!!errors.name}
          {...form.register("name")}
        />
        {errors.name && (
          <p className="text-sm text-destructive">{errors.name.message}</p>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="cf-phone">{t("phone")}</Label>
        <Input
          id="cf-phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          aria-invalid={!!errors.phone}
          {...form.register("phone")}
        />
        {errors.phone && (
          <p className="text-sm text-destructive">{errors.phone.message}</p>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="cf-concern">{t("concern")}</Label>
        <Textarea
          id="cf-concern"
          rows={3}
          placeholder={t("concernPlaceholder")}
          aria-invalid={!!errors.concern}
          {...form.register("concern")}
        />
      </div>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">
          {t("preferredContact")}
        </legend>
        <RadioGroup
          value={form.watch("preferredContact")}
          onValueChange={(v) =>
            form.setValue("preferredContact", v as "whatsapp" | "call")
          }
          className="flex gap-3"
        >
          <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border px-4 has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-surface-blush">
            <RadioGroupItem value="whatsapp" />
            {t("whatsapp")}
          </label>
          <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border px-4 has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-surface-blush">
            <RadioGroupItem value="call" />
            {t("phoneCall")}
          </label>
        </RadioGroup>
      </fieldset>
      <Button type="submit" size="lg" disabled={sending} className="w-full">
        {sending ? t("sending") : t("send")}
      </Button>
      <p className="text-xs text-muted-foreground">{t("disclaimer")}</p>
    </form>
  );
}

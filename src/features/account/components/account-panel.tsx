"use client";

import { forgetCartSync } from "./account-sync";
import { SignOut } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCartStore } from "@/features/cart/store";
import { useWishlistStore } from "@/features/cart/wishlist-store";
import { signOutAction, updateProfileAction } from "../actions";
import type { CustomerSession } from "../api/session";

/**
 * The signed-in account view: who you are, the details checkout will prefill, and a
 * way out. Order history is rendered by the page above this (a server component), so
 * it never round-trips through the browser.
 */
export function AccountPanel({ session }: { session: CustomerSession }) {
  const t = useTranslations("account");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const formId = useId();

  const [fullName, setFullName] = useState(session.fullName ?? "");
  const [phone, setPhone] = useState(session.phone ?? "");
  const [pending, startTransition] = useTransition();
  const [signingOut, startSignOut] = useTransition();

  function save(event: React.FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const result = await updateProfileAction({ fullName, phone });
      if (result.ok) {
        toast.success(t("saved"));
        router.refresh();
      } else {
        toast.error(tCommon("retry"));
      }
    });
  }

  return (
    <div className="flex flex-col gap-4 rounded-2xl bg-card p-6 shadow-sm sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-2xl font-semibold">
            {t("greeting", { name: session.fullName ?? t("friend") })}
          </h2>
          {session.email && (
            <p dir="ltr" className="truncate text-sm text-muted-foreground">
              {session.email}
            </p>
          )}
        </div>
        <Button
          type="button"
          variant="secondary"
          disabled={signingOut}
          onClick={() =>
            startSignOut(async () => {
              await signOutAction();
              // The cart and wishlist are safely on the server under this account.
              // Leaving them in localStorage would hand the next person on a shared
              // phone the previous shopper's basket.
              forgetCartSync();
              useCartStore.getState().clear();
              useWishlistStore.getState().clear();
              router.refresh();
            })
          }
          className="gap-2"
        >
          <SignOut size={16} aria-hidden="true" />
          {t("signOut")}
        </Button>
      </div>

      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${formId}-name`}>{t("fullName")}</Label>
          <Input
            id={`${formId}-name`}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            autoComplete="name"
            minLength={2}
            required
            className="h-12"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${formId}-phone`}>{t("phone")}</Label>
          <Input
            id={`${formId}-phone`}
            type="tel"
            inputMode="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            autoComplete="tel"
            placeholder="01XXXXXXXXX"
            className="h-12"
          />
        </div>
        <div className="sm:col-span-2">
          <Button type="submit" disabled={pending} className="h-11">
            {pending ? tCommon("saving") : tCommon("save")}
          </Button>
        </div>
      </form>
    </div>
  );
}

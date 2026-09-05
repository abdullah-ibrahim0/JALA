"use client";

import { Eye, EyeSlash, Heart, ShoppingBagOpen, Truck } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { signInAction, signUpAction, type AuthError } from "../actions";

type Mode = "signIn" | "signUp";

const REASONS = [
  { key: "cart", icon: ShoppingBagOpen },
  { key: "wishlist", icon: Heart },
  { key: "orders", icon: Truck },
] as const;

/**
 * Email + password, deliberately. It needs no SMS provider and no OAuth client, so
 * the store can take real accounts the day it ships.
 *
 * Signing in is never required: the cart, the wishlist and checkout all work as a
 * guest. This page says what an account adds rather than demanding one, and the
 * reasons listed are the three things that actually survive a signed-in session.
 */
export function AuthForm({ initialMode = "signIn" }: { initialMode?: Mode }) {
  const t = useTranslations("account");
  const router = useRouter();
  const formId = useId();

  const [mode, setMode] = useState<Mode>(initialMode);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<AuthError | null>(null);
  const [checkInbox, setCheckInbox] = useState(false);
  const [pending, startTransition] = useTransition();

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
    setCheckInbox(false);
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result =
        mode === "signIn"
          ? await signInAction({ email, password })
          : await signUpAction({ email, password, fullName });

      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (result.needsEmailConfirmation) {
        setCheckInbox(true);
        return;
      }
      // The layout reads the session on the server, so a refresh is what makes the
      // header, the account page and the cart sync all agree at once.
      router.refresh();
    });
  }

  if (checkInbox) {
    return (
      <div className="rounded-2xl bg-card p-6 shadow-sm sm:p-8">
        <h2 className="font-display text-2xl font-semibold">
          {t("confirmTitle")}
        </h2>
        <p className="mt-2 text-muted-foreground">
          {t("confirmBody", { email })}
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
      <form
        onSubmit={submit}
        className="flex flex-col gap-4 rounded-2xl bg-card p-6 shadow-sm sm:p-8"
      >
        <div
          role="tablist"
          aria-label={t("title")}
          className="flex rounded-full bg-secondary p-1"
        >
          {(["signIn", "signUp"] as const).map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={mode === value}
              onClick={() => switchMode(value)}
              className={cn(
                "h-10 flex-1 rounded-full text-sm font-semibold transition-colors",
                mode === value
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t(value)}
            </button>
          ))}
        </div>

        {mode === "signUp" && (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${formId}-name`}>{t("fullName")}</Label>
            <Input
              id={`${formId}-name`}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              autoComplete="name"
              required
              minLength={2}
              className="h-12"
            />
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${formId}-email`}>{t("email")}</Label>
          <Input
            id={`${formId}-email`}
            type="email"
            dir="ltr"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
            className="h-12"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${formId}-password`}>{t("password")}</Label>
          <div className="relative">
            <Input
              id={`${formId}-password`}
              type={showPassword ? "text" : "password"}
              dir="ltr"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={
                mode === "signIn" ? "current-password" : "new-password"
              }
              required
              minLength={8}
              className="h-12 pe-12"
              aria-describedby={
                mode === "signUp" ? `${formId}-password-hint` : undefined
              }
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? t("hidePassword") : t("showPassword")}
              className="absolute end-1 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              {showPassword ? (
                <EyeSlash size={18} aria-hidden="true" />
              ) : (
                <Eye size={18} aria-hidden="true" />
              )}
            </button>
          </div>
          {mode === "signUp" && (
            <p
              id={`${formId}-password-hint`}
              className="text-xs text-muted-foreground"
            >
              {t("passwordHint")}
            </p>
          )}
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-xl bg-destructive/10 px-3 py-2.5 text-sm font-medium text-destructive"
          >
            {t(`error.${error}`)}
          </p>
        )}

        <Button
          type="submit"
          size="lg"
          disabled={pending}
          className="h-12 text-base"
        >
          {pending ? t("submitting") : t(mode)}
        </Button>

        <p className="text-center text-sm text-muted-foreground">
          {mode === "signIn" ? t("noAccount") : t("haveAccount")}{" "}
          <button
            type="button"
            onClick={() => switchMode(mode === "signIn" ? "signUp" : "signIn")}
            className="font-semibold text-magenta hover:underline"
          >
            {mode === "signIn" ? t("signUp") : t("signIn")}
          </button>
        </p>
      </form>

      <aside className="flex flex-col gap-4 rounded-2xl bg-surface-blush p-6 sm:p-8">
        <h2 className="font-display text-lg font-semibold">{t("whyTitle")}</h2>
        <ul className="flex flex-col gap-3">
          {REASONS.map(({ key, icon: ReasonIcon }) => (
            <li key={key} className="flex items-start gap-3 text-sm">
              <span className="mt-px flex size-7 shrink-0 items-center justify-center rounded-full bg-card text-magenta">
                <ReasonIcon size={15} weight="fill" aria-hidden="true" />
              </span>
              <span>{t(`why.${key}`)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-auto text-xs text-muted-foreground">{t("guestNote")}</p>
      </aside>
    </div>
  );
}

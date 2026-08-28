"use client";

import { X } from "@phosphor-icons/react";
import { useState } from "react";
import { useTranslations } from "next-intl";

export const ANNOUNCEMENT_COOKIE = "jala_announcement_dismissed";

/**
 * Free-shipping announcement (BRIEF §8.2 #1). Dismissal is stored in a cookie so the
 * SERVER decides whether to render it — no appear/disappear flash, no layout shift.
 * The store layout checks the cookie before mounting this at all.
 */
export function AnnouncementBar({ message }: { message: string }) {
  const t = useTranslations("announcement");
  const [visible, setVisible] = useState(true);

  if (!visible) return null;

  return (
    <div className="bg-primary text-primary-foreground">
      <div className="mx-auto flex max-w-6xl items-center justify-center gap-2 px-4 py-2 text-sm font-medium">
        <p className="text-center">{message}</p>
        <button
          type="button"
          aria-label={t("dismiss")}
          className="rounded-full p-1 transition-colors hover:bg-primary-pressed focus-visible:outline-2 focus-visible:outline-primary-foreground"
          onClick={() => {
            setVisible(false);
            // Dismissal keyed to the message: a NEW announcement reappears.
            document.cookie = `${ANNOUNCEMENT_COOKIE}=${encodeURIComponent(message)}; path=/; max-age=${60 * 60 * 24 * 90}; samesite=lax`;
          }}
        >
          <X size={14} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

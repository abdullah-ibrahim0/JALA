"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

/**
 * Admin error boundary: staff see the real message (they need it to report the bug),
 * unlike the storefront where errors stay generic.
 */
export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("admin.common");
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4 rounded-2xl bg-card p-6 shadow-sm">
      <p className="font-semibold text-destructive">{t("error")}</p>
      <pre
        dir="ltr"
        className="overflow-x-auto rounded-xl bg-secondary p-3 text-xs whitespace-pre-wrap"
      >
        {error.message}
        {error.digest ? `\n${error.digest}` : ""}
      </pre>
      <Button type="button" onClick={reset} className="self-start">
        {t("retry")}
      </Button>
    </div>
  );
}

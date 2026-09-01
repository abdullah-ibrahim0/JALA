"use client";

import Image from "next/image";
import { useState } from "react";
import { brandLogoPlate, resolveBrandLogoUrl } from "../api/images";

/**
 * Brand mark (BRIEF §8.5): admin-uploaded logo → shipped official asset → wordmark
 * fallback in the display face. Never a broken-image icon. Logos never mirror in
 * RTL (§13.4) and alt text is the brand name.
 */
export function BrandLogo({
  slug,
  nameEn,
  nameAr,
  logoPath,
  className,
}: {
  slug: string;
  nameEn: string;
  nameAr: string;
  logoPath: string | null;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const url = resolveBrandLogoUrl(slug, logoPath);
  const plate = brandLogoPlate(slug, logoPath);

  if (url && !failed) {
    return (
      <span
        className={`${className ?? "relative block h-10 w-full"} ${plate === "dark" ? "rounded-lg bg-primary p-1.5" : ""}`}
        dir="ltr"
      >
        <Image
          src={url}
          alt={nameEn}
          fill
          sizes="160px"
          className="object-contain"
          onError={() => setFailed(true)}
          unoptimized={url.endsWith(".svg")}
        />
      </span>
    );
  }

  // Imported brands have no Arabic name — never render an empty tile. The English
  // wordmark is the honest fallback (brand names are Latin), Arabic when we have it.
  return (
    <span
      dir={nameAr ? "rtl" : "ltr"}
      className="font-display text-center text-base font-semibold leading-tight text-foreground"
    >
      {nameAr ?? nameEn}
    </span>
  );
}

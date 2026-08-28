"use client";

import Image from "next/image";
import { useState } from "react";

/**
 * Brand mark with the BRIEF §8.5 fallback: when no logo exists (or it 404s),
 * the brand name set in the display face — never a broken-image icon.
 * Logos never mirror in RTL (§13.4) and alt text is the brand name.
 */
export function BrandLogo({
  nameEn,
  nameAr,
  logoUrl,
}: {
  nameEn: string;
  nameAr: string;
  logoUrl: string | null;
}) {
  const [failed, setFailed] = useState(false);

  if (logoUrl && !failed) {
    return (
      <span className="relative block h-10 w-full" dir="ltr">
        <Image
          src={logoUrl}
          alt={nameEn}
          fill
          sizes="128px"
          className="object-contain"
          onError={() => setFailed(true)}
        />
      </span>
    );
  }

  return (
    <span className="font-display text-center text-base font-semibold leading-tight text-foreground">
      {nameAr}
    </span>
  );
}

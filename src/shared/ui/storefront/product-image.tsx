"use client";

import Image from "next/image";
import { useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Product image with reserved space (CLS budget, BRIEF §8.3) and an honest branded
 * fallback — the product's initial in the display face on a blush tile, never a
 * broken-image icon. Used until the media pipeline uploads real photography too.
 */
export function ProductImage({
  src,
  alt,
  sizes,
  priority = false,
  className,
}: {
  src: string | null;
  alt: string;
  sizes: string;
  priority?: boolean;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <div
      className={cn(
        "relative aspect-[4/5] w-full overflow-hidden rounded-lg bg-surface-blush",
        className,
      )}
    >
      {src && !failed ? (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          className="object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <div
          aria-hidden="true"
          className="flex h-full w-full items-center justify-center"
        >
          <span className="font-display text-5xl font-semibold text-blush">
            {alt.charAt(0)}
          </span>
        </div>
      )}
    </div>
  );
}

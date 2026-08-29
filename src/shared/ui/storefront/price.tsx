import { useTranslations } from "next-intl";
import { formatPrice } from "@/shared/lib/format";
import { cn } from "@/lib/utils";

/**
 * Price display: Latin digits in both locales, tabular figures, LTR-isolated
 * (BRIEF §13.8). Strikethrough compare-at only when the saving is real.
 */
export function Price({
  finalEgp,
  compareAtEgp,
  isFromPrice = false,
  className,
}: {
  finalEgp: number;
  compareAtEgp?: number | null;
  isFromPrice?: boolean;
  className?: string;
}) {
  const t = useTranslations("common");
  const main = formatPrice(finalEgp);

  return (
    <span
      className={cn("inline-flex flex-wrap items-baseline gap-x-2", className)}
    >
      <span className="price font-semibold">
        {isFromPrice ? t("from", { price: main }) : main}
      </span>
      {compareAtEgp != null && (
        <s className="price text-sm font-normal text-muted-foreground">
          {formatPrice(compareAtEgp)}
        </s>
      )}
    </span>
  );
}

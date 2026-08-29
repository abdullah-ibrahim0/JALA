import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Reveal } from "@/shared/ui/motion/reveal";
import { toCardData } from "../api/catalog";
import type { Product, Promotion } from "../types";
import { ProductCard } from "./product-card";

/**
 * Product listing grid: 2-up mobile → 4-up desktop, reserved image space (CLS),
 * empty state that invites action instead of shrugging (BRIEF §4.4).
 */
export async function ProductGrid({
  products,
  promotions,
}: {
  products: Product[];
  promotions: Promotion[];
}) {
  const t = await getTranslations("shop");
  const tNav = await getTranslations("nav");

  if (products.length === 0) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-2xl bg-surface-blush px-6 py-14 text-center">
        <p className="font-display text-2xl font-semibold">{t("empty")}</p>
        <p className="text-muted-foreground">{t("emptyHint")}</p>
        <Link
          href="/consultation"
          className="mt-2 rounded-lg bg-primary px-5 py-2.5 font-semibold text-primary-foreground hover:bg-primary-pressed"
        >
          {tNav("consultation")}
        </Link>
      </div>
    );
  }

  const cards = products
    .map((p) => toCardData(p, promotions))
    .filter((c) => c !== null);

  return (
    <Reveal
      stagger
      className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-4"
    >
      {cards.map((card) => (
        <div key={card.product.id} data-reveal-item>
          <ProductCard data={card} />
        </div>
      ))}
    </Reveal>
  );
}

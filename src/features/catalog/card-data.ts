import {
  computeEffectivePrice,
  lowestEffectivePrice,
} from "@/shared/lib/pricing";
import type { Product, ProductCardData, Promotion } from "./types";

const NEW_WINDOW_DAYS = 45;

/**
 * Product → card data (price resolution + NEW badge). Pure — safe from both
 * server components and the client-side browse/"load more" path.
 */
export function toCardData(
  product: Product,
  promotions: Promotion[],
): ProductCardData | null {
  const priceable = {
    id: product.id,
    brandId: product.brandId,
    categoryId: product.categoryId,
  };
  const inStock = product.variants.filter((v) => v.stockQty > 0);
  const pool = inStock.length > 0 ? inStock : product.variants;
  const price = lowestEffectivePrice(pool, priceable, promotions);
  if (!price) return null;
  const prices = new Set(
    product.variants.map(
      (v) => computeEffectivePrice(v, priceable, promotions).finalEgp,
    ),
  );
  return {
    product,
    price,
    isFromPrice: prices.size > 1,
    isNew:
      Date.now() - new Date(product.createdAt).getTime() <
      NEW_WINDOW_DAYS * 24 * 60 * 60 * 1000,
  };
}

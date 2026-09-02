#!/usr/bin/env node
/**
 * Regenerate docs/asset-gaps.json — what product photos and brand logos are still
 * missing, ranked so the next sourcing pass starts where it matters.
 *
 * "Missing" means: no entry in the shipped manifest AND no file on disk. Admin
 * uploads live in Supabase Storage and aren't visible from here, so a product the
 * owner has photographed themselves may show as missing; that is the safe direction
 * to be wrong in.
 *
 *   node scripts/asset-gaps.mjs
 */
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { repoRoot } from "./lib/load-env.mjs";

const read = async (p) => JSON.parse(await readFile(join(repoRoot, p), "utf8"));

const catalog = await read("scripts/data/jala-catalog.json");
const productImages = await read("src/features/catalog/assets/product-images.json");
const brandLogos = await read("src/features/catalog/assets/brand-logos.json");

const hasPhoto = (slug) =>
  Boolean(productImages[slug]) ||
  existsSync(join(repoRoot, "public/products", slug, "1.webp"));

const missing = catalog.products.filter((p) => !hasPhoto(p.slug));

const brandName = new Map(catalog.brands.map((b) => [b.slug, b.nameEn]));
const byBrand = new Map();
for (const p of missing) {
  const row = byBrand.get(p.brandSlug) ?? {
    slug: p.brandSlug,
    name: brandName.get(p.brandSlug) ?? p.brandSlug,
    missing: 0,
    best: 0,
  };
  row.missing += 1;
  if (p.bestSeller) row.best += 1;
  byBrand.set(p.brandSlug, row);
}

const brandsMissingLogos = catalog.brands
  .filter((b) => !brandLogos[b.slug]?.path)
  .map((b) => b.slug);

const covered = catalog.products.length - missing.length;

await writeFile(
  join(repoRoot, "docs/asset-gaps.json"),
  JSON.stringify(
    {
      generatedAt: new Date().toISOString().slice(0, 10),
      coverage: {
        products: catalog.products.length,
        withPhoto: covered,
        percent: Number(((100 * covered) / catalog.products.length).toFixed(1)),
        bestSellers: catalog.products.filter((p) => p.bestSeller).length,
        bestSellersWithPhoto: catalog.products.filter(
          (p) => p.bestSeller && hasPhoto(p.slug),
        ).length,
      },
      // Bestsellers first, then depth — the order a sourcing pass should work in.
      byBrand: [...byBrand.values()].sort(
        (a, b) => b.best - a.best || b.missing - a.missing,
      ),
      brandsMissingLogos,
      productsMissingPhotos: missing.map((p) => ({
        slug: p.slug,
        nameEn: p.nameEn,
        brandSlug: p.brandSlug,
        bestSeller: p.bestSeller,
      })),
    },
    null,
    2,
  ) + "\n",
);

console.log(
  `photos: ${covered}/${catalog.products.length} (${((100 * covered) / catalog.products.length).toFixed(1)}%)  ·  ${missing.length} missing across ${byBrand.size} brands`,
);
console.log(`brand logos missing: ${brandsMissingLogos.length}`);
console.log("wrote docs/asset-gaps.json");

/**
 * Seeds the imported catalog (scripts/data/jala-catalog.json) into the JALA database.
 *
 * Usage:
 *   node scripts/seed-catalog.mjs --dry-run
 *   DATABASE_URL="postgresql://..." node scripts/seed-catalog.mjs
 *
 * DATABASE_URL is the Supabase connection string (Dashboard → Connect → Session pooler).
 * Idempotent: rows are matched by slug; existing products are never modified, so owner
 * edits and the original hand-made catalog survive re-runs.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const HERE = dirname(fileURLToPath(import.meta.url));
const data = JSON.parse(
  readFileSync(join(HERE, "data/jala-catalog.json"), "utf8"),
);
const dryRun = process.argv.includes("--dry-run");

const summary = {
  categoriesInserted: 0,
  brandsInserted: 0,
  productsInserted: 0,
  productsSkippedExisting: 0,
  variantsInserted: 0,
};

function validate() {
  const catSlugs = new Set([
    // pre-existing tree from supabase/seed.sql
    "skincare",
    "makeup",
    "hair",
    "body",
    "cleanser",
    "toner",
    "serum",
    "moisturizer",
    "sun-care",
    "mask",
    "eye-lip",
    ...data.categories.map((c) => c.slug),
  ]);
  const brandSlugs = new Set([
    "cosrx",
    "anua",
    "beauty-of-joseon",
    "medicube",
    "torriden",
    "round-lab",
    "isntree",
    "some-by-mi",
    "axis-y",
    "tirtir",
    "im-from",
    "mixsoon",
    "purito",
    "skin1004",
    "haruharu-wonder",
    "dr-althea",
    "tocobo",
    "mary-and-may",
    "celimax",
    "glow-recipe",
    "numbuzin",
    "paulas-choice",
    "eqqualberry",
    "arencia",
    "farmstay",
    "epii",
    "seoul-1988",
    "tresia",
    ...data.brands.map((b) => b.slug),
  ]);
  const slugs = new Set();
  const problems = [];
  for (const p of data.products) {
    if (slugs.has(p.slug)) problems.push(`duplicate slug: ${p.slug}`);
    slugs.add(p.slug);
    if (!catSlugs.has(p.categorySlug))
      problems.push(`${p.slug}: unknown category ${p.categorySlug}`);
    if (!brandSlugs.has(p.brandSlug))
      problems.push(`${p.slug}: unknown brand ${p.brandSlug}`);
    if (p.variants.length === 0) problems.push(`${p.slug}: no variants`);
    if (p.variants.filter((v) => v.isDefault).length !== 1)
      problems.push(`${p.slug}: default variant count != 1`);
    for (const v of p.variants) {
      if (!Number.isInteger(v.priceEgp) || v.priceEgp < 0)
        problems.push(`${p.slug}: bad price`);
      if (v.compareAtPriceEgp != null && v.compareAtPriceEgp <= v.priceEgp)
        problems.push(`${p.slug}: compare_at <= price`);
    }
  }
  return problems;
}

const problems = validate();
if (problems.length) {
  console.error(`Validation failed (${problems.length}):`);
  for (const p of problems.slice(0, 20)) console.error("  -", p);
  process.exit(1);
}
console.log(
  `Catalog OK: ${data.products.length} products / ${data.products.reduce((s, p) => s + p.variants.length, 0)} variants / ${data.brands.length} new brands / ${data.categories.length} category rows`,
);
if (dryRun) {
  console.log("Dry run — nothing written.");
  process.exit(0);
}

const url = process.env.DATABASE_URL;
if (!url) {
  console.error(
    "Set DATABASE_URL (Supabase Dashboard → Connect → Session pooler URI).",
  );
  process.exit(1);
}
const client = new pg.Client({
  connectionString: url,
  ssl: /localhost|127\.0\.0\.1/.test(url)
    ? undefined
    : { rejectUnauthorized: false },
});
await client.connect();

try {
  // 0. Storefront browse function (create or replace — safe to re-run)
  await client.query(
    readFileSync(join(HERE, "../supabase/browse.sql"), "utf8"),
  );
  console.log("browse_catalog function applied");

  // 1. Categories — parents before children (data is ordered; parents have parent: null)
  for (const c of [...data.categories].sort(
    (a, b) => (a.parent ? 1 : 0) - (b.parent ? 1 : 0),
  )) {
    const res = await client.query(
      `insert into public.categories (slug, parent_id, name_en, name_ar, sort_order, active)
       values ($1, (select id from public.categories where slug = $2), $3, $4, $5, true)
       on conflict (slug) do nothing`,
      [c.slug, c.parent, c.en, c.ar, c.sort],
    );
    summary.categoriesInserted += res.rowCount;
  }

  // 2. Brands
  for (const b of data.brands) {
    const res = await client.query(
      `insert into public.brands (slug, name_en, featured, verified, active, sort_order, search_aliases)
       values ($1, $2, $3, $4, $5, $6, $7)
       on conflict (slug) do nothing`,
      [
        b.slug,
        b.nameEn,
        b.featured,
        b.verified,
        b.active,
        b.sortOrder,
        b.searchAliases,
      ],
    );
    summary.brandsInserted += res.rowCount;
  }

  // 3. Products + variants, chunked transactions
  const CHUNK = 100;
  for (let i = 0; i < data.products.length; i += CHUNK) {
    const chunk = data.products.slice(i, i + CHUNK);
    await client.query("begin");
    try {
      for (const p of chunk) {
        const res = await client.query(
          `insert into public.products
             (slug, brand_id, category_id, name_en, short_desc_en, short_desc_ar,
              how_to_use_en, how_to_use_ar, skin_concerns, search_aliases,
              featured, best_seller, active)
           values ($1,
             (select id from public.brands where slug = $2),
             (select id from public.categories where slug = $3),
             $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
           on conflict (slug) do nothing
           returning id`,
          [
            p.slug,
            p.brandSlug,
            p.categorySlug,
            p.nameEn,
            p.shortDescEn,
            p.shortDescAr,
            p.howToUseEn,
            p.howToUseAr,
            p.skinConcerns,
            p.searchAliases,
            p.featured,
            p.bestSeller,
            p.active,
          ],
        );
        if (res.rowCount === 0) {
          summary.productsSkippedExisting++;
          continue; // existing product (e.g. the original hand-made catalog) — untouched
        }
        const productId = res.rows[0].id;
        summary.productsInserted++;
        for (const v of p.variants) {
          await client.query(
            `insert into public.product_variants
               (product_id, label_en, price_egp, compare_at_price_egp, stock_qty, is_default, active, sort_order)
             values ($1, $2, $3, $4, $5, $6, $7, $8)`,
            [
              productId,
              v.labelEn,
              v.priceEgp,
              v.compareAtPriceEgp,
              v.stockQty,
              v.isDefault,
              v.active,
              v.sortOrder,
            ],
          );
          summary.variantsInserted++;
        }
      }
      await client.query("commit");
    } catch (e) {
      await client.query("rollback");
      throw e;
    }
    if ((i / CHUNK) % 5 === 0)
      console.log(
        `  ${Math.min(i + CHUNK, data.products.length)}/${data.products.length}…`,
      );
  }

  console.log("Done:", JSON.stringify(summary, null, 2));
} finally {
  await client.end();
}

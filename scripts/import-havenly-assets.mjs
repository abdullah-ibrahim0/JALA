#!/usr/bin/env node
/**
 * Import product photos and brand logos from havenlycosmetics.com into Supabase:
 *   1. Download from the public Shopify feed (slug === product handle).
 *   2. Normalize with sharp (same packshot / logo pipelines as the local scripts).
 *   3. Upload to Storage (`product-images` / `brand-logos` buckets).
 *   4. Write paths to Postgres (`product_images.path`, `brands.logo_path`).
 *
 * Required env (pass on the command line — never commit the service-role key):
 *   NEXT_PUBLIC_SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY   — Dashboard → Settings → API
 *
 * Usage:
 *   node scripts/import-havenly-assets.mjs --dry-run
 *   node scripts/import-havenly-assets.mjs --products --limit 50
 *   node scripts/import-havenly-assets.mjs --logos-only
 *   node scripts/import-havenly-assets.mjs --match-stats
 */
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { loadEnv, repoRoot } from "./lib/load-env.mjs";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { normalizePackshotBuffer } from "./normalize-product-images.mjs";

loadEnv();

const HAVENLY = "https://havenlycosmetics.com";
const TODAY = new Date().toISOString().slice(0, 10);
const LOGO_CANVAS = { width: 400, height: 200 };
const LOGO_PADDING = 24;
const LOGO_MAX_UPSCALE = 2;
const LOGO_WEBP_QUALITY = 90;
const DELAY_MS = 200;
const PAGE_SIZE = 500;

const args = parseArgs(process.argv.slice(2));

function parseArgs(argv) {
  const opts = {
    dryRun: false,
    products: true,
    logos: true,
    limit: Infinity,
    brand: null,
    slug: null,
    matchStats: false,
    force: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--dry-run") opts.dryRun = true;
    else if (a === "--products") opts.products = true;
    else if (a === "--logos") opts.logos = true;
    else if (a === "--products-only") {
      opts.products = true;
      opts.logos = false;
    } else if (a === "--logos-only") {
      opts.products = false;
      opts.logos = true;
    } else if (a === "--limit") opts.limit = Number(argv[++i]);
    else if (a === "--brand") opts.brand = argv[++i];
    else if (a === "--slug") opts.slug = argv[++i];
    else if (a === "--match-stats") opts.matchStats = true;
    else if (a === "--force") opts.force = true;
    else if (a === "--help" || a === "-h") {
      console.log(`Usage: node scripts/import-havenly-assets.mjs [options]
  --dry-run          match + plan only, no uploads
  --products-only    product packshots only
  --logos-only       brand logos only
  --limit N          cap imports per run
  --brand <slug>     only this brand's products
  --slug <slug>      single product slug
  --force            re-import even when default slot already exists`);
      process.exit(0);
    } else throw new Error(`Unknown argument: ${a}`);
  }
  return opts;
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function createSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url) throw new Error("NEXT_PUBLIC_SUPABASE_URL is missing");
  if (!serviceKey && !args.matchStats) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is missing");
  }
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": "JALA-asset-import/1.0" },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function fetchAllHavenlyProducts() {
  const map = new Map();
  for (let page = 1; ; page += 1) {
    const data = await fetchJson(
      `${HAVENLY}/products.json?limit=250&page=${page}`,
    );
    for (const p of data.products) map.set(p.handle, p);
    process.stdout.write(`\rHavenly products page ${page} (${map.size} total)`);
    if (data.products.length < 250) break;
    await sleep(DELAY_MS);
  }
  console.log("");
  return map;
}

async function fetchAllHavenlyCollections() {
  const map = new Map();
  for (let page = 1; ; page += 1) {
    const data = await fetchJson(
      `${HAVENLY}/collections.json?limit=250&page=${page}`,
    );
    for (const c of data.collections) map.set(c.handle, c);
    if (data.collections.length < 250) break;
    await sleep(DELAY_MS);
  }
  return map;
}

async function fetchDbProducts(supabase) {
  const all = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from("products")
      .select(
        "id, slug, name_en, brand:brands!inner(slug), images:product_images(path)",
      )
      .eq("active", true)
      .order("slug")
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    if (!data?.length) break;
    all.push(...data);
    if (data.length < PAGE_SIZE) break;
  }
  let rows = all.map((p) => ({
    id: p.id,
    slug: p.slug,
    name_en: p.name_en,
    brand_slug: p.brand?.slug ?? "",
    image_paths: (p.images ?? []).map((i) => i.path),
  }));
  if (args.brand) rows = rows.filter((r) => r.brand_slug === args.brand);
  if (args.slug) rows = rows.filter((r) => r.slug === args.slug);
  return rows;
}

function pickProductImageUrl(product) {
  const images = product.images ?? [];
  if (images.length > 0) {
    const best = images.reduce((a, b) =>
      (b.width ?? 0) * (b.height ?? 0) > (a.width ?? 0) * (a.height ?? 0)
        ? b
        : a,
    );
    return best.src;
  }
  return product.image?.src ?? null;
}

async function downloadImage(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": "JALA-asset-import/1.0" },
  });
  if (!res.ok) throw new Error(`download ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 500) throw new Error("image too small");
  const meta = await sharp(buf).metadata();
  if (!meta.width || meta.width < 100) throw new Error("not a valid image");
  return buf;
}

async function normalizeLogoBuffer(input) {
  const meta = await sharp(input, { animated: false }).metadata();
  if (!meta.width || !meta.height) throw new Error("bad logo dimensions");

  const rgba = await sharp(input).toColourspace("srgb").ensureAlpha().png().toBuffer();
  let trimmed = rgba;
  let tw = meta.width;
  let th = meta.height;
  try {
    const t = await sharp(rgba)
      .trim({ threshold: 12 })
      .png()
      .toBuffer({ resolveWithObject: true });
    if (t.info.width >= 8 && t.info.height >= 8) {
      trimmed = t.data;
      tw = t.info.width;
      th = t.info.height;
    }
  } catch {
    // keep untrimmed
  }

  const boxW = LOGO_CANVAS.width - 2 * LOGO_PADDING;
  const boxH = LOGO_CANVAS.height - 2 * LOGO_PADDING;
  const scale = Math.min(boxW / tw, boxH / th, LOGO_MAX_UPSCALE);
  const w = Math.max(1, Math.round(tw * scale));
  const h = Math.max(1, Math.round(th * scale));
  const left = Math.floor((LOGO_CANVAS.width - w) / 2);
  const top = Math.floor((LOGO_CANVAS.height - h) / 2);

  return sharp(trimmed)
    .resize(w, h, { fit: "fill", kernel: sharp.kernel.lanczos3 })
    .extend({
      top,
      bottom: LOGO_CANVAS.height - h - top,
      left,
      right: LOGO_CANVAS.width - w - left,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .webp({ quality: LOGO_WEBP_QUALITY })
    .toBuffer();
}

async function uploadBuffer(supabase, bucket, path, data, contentType) {
  const { error } = await supabase.storage.from(bucket).upload(path, data, {
    contentType,
    upsert: true,
  });
  if (error) throw new Error(error.message);
}

async function upsertProductImage(supabase, productId, storagePath, altEn) {
  await supabase
    .from("product_images")
    .delete()
    .eq("product_id", productId)
    .eq("path", storagePath);
  const { error } = await supabase.from("product_images").insert({
    product_id: productId,
    path: storagePath,
    alt_en: altEn,
    sort_order: 0,
  });
  if (error) throw new Error(error.message);
}

async function importProducts(supabase) {
  const havenly = await fetchAllHavenlyProducts();
  const rows = await fetchDbProducts(supabase);

  const stats = { matched: 0, skipped: 0, uploaded: 0, failed: 0, noSource: 0 };
  let done = 0;

  for (const row of rows) {
    if (done >= args.limit) break;

    const paths = row.image_paths ?? [];
    const storagePath = `products/${row.id}/1.webp`;

    if (!args.force && paths.some((p) => p && p.length > 0)) {
      stats.skipped += 1;
      continue;
    }

    const havenlyProduct = havenly.get(row.slug);
    if (!havenlyProduct) {
      stats.noSource += 1;
      continue;
    }

    const imageUrl = pickProductImageUrl(havenlyProduct);
    if (!imageUrl) {
      stats.noSource += 1;
      continue;
    }

    stats.matched += 1;

    if (args.dryRun) {
      console.log(`[dry-run] ${row.slug} ← ${imageUrl.slice(0, 72)}…`);
      done += 1;
      continue;
    }

    try {
      const raw = await downloadImage(imageUrl);
      const { data } = await normalizePackshotBuffer(raw, { trim: true });
      await uploadBuffer(supabase, "product-images", storagePath, data, "image/webp");
      await upsertProductImage(supabase, row.id, storagePath, row.name_en);

      stats.uploaded += 1;
      done += 1;
      if (stats.uploaded % 25 === 0) {
        console.log(`… ${stats.uploaded} uploaded (${row.slug})`);
      }
      await sleep(DELAY_MS);
    } catch (err) {
      stats.failed += 1;
      console.error(`FAIL ${row.slug}: ${err.message}`);
    }
  }

  console.log("\nProducts:", stats);
  return stats;
}

async function importLogos(supabase) {
  const collections = await fetchAllHavenlyCollections();
  const { data: brands, error } = await supabase
    .from("brands")
    .select("id, slug, name_en")
    .is("logo_path", null)
    .neq("slug", "others")
    .order("slug");
  if (error) throw new Error(error.message);

  const stats = { matched: 0, skipped: 0, uploaded: 0, failed: 0, noSource: 0 };

  for (const brand of brands ?? []) {
    const collection = collections.get(brand.slug);
    const imageUrl = collection?.image?.src;
    if (!imageUrl) {
      stats.noSource += 1;
      continue;
    }

    stats.matched += 1;
    const storagePath = `brands/${brand.slug}.webp`;

    if (args.dryRun) {
      console.log(`[dry-run] logo ${brand.slug} ← ${imageUrl.slice(0, 72)}…`);
      continue;
    }

    try {
      const raw = await downloadImage(imageUrl);
      const data = await normalizeLogoBuffer(raw);
      await uploadBuffer(supabase, "brand-logos", storagePath, data, "image/webp");

      const { error: updateError } = await supabase
        .from("brands")
        .update({
          logo_path: storagePath,
          logo_source_url: imageUrl,
          logo_retrieved_at: `${TODAY}T00:00:00Z`,
        })
        .eq("id", brand.id);
      if (updateError) throw new Error(updateError.message);

      stats.uploaded += 1;
      console.log(`ok  logo ${brand.slug} → ${storagePath}`);
      await sleep(DELAY_MS);
    } catch (err) {
      stats.failed += 1;
      console.error(`FAIL logo ${brand.slug}: ${err.message}`);
    }
  }

  console.log("\nLogos:", stats);
  return stats;
}

async function printMatchStats() {
  const catalog = JSON.parse(
    readFileSync(join(repoRoot, "scripts/data/jala-catalog.json"), "utf8"),
  );
  const havenly = await fetchAllHavenlyProducts();
  const collections = await fetchAllHavenlyCollections();

  let productMatch = 0;
  let productMiss = 0;
  for (const p of catalog.products) {
    const hp = havenly.get(p.slug);
    if (hp && pickProductImageUrl(hp)) productMatch += 1;
    else productMiss += 1;
  }

  const missingLogos = [
    "chanel-paris",
    "dsquared2",
    "wishful",
    "topface",
    "paul-vess",
    "moms-bath-recipe",
    "moev",
    "duo",
    "wadi-al-khaleej",
    "secret-solution",
  ];
  console.log("\nHavenly match stats");
  console.log(`  Products with image: ${productMatch} / ${catalog.products.length}`);
  console.log(`  Products no Havenly image: ${productMiss}`);
  console.log("\n  Missing logos on Havenly collections:");
  for (const slug of missingLogos) {
    const col = collections.get(slug);
    const img = col?.image?.src;
    console.log(`    ${slug}: ${img ? "yes" : "no"}`);
  }
}

async function main() {
  if (args.matchStats) {
    await printMatchStats();
    return;
  }

  const supabase = createSupabase();

  if (args.dryRun) {
    console.log("DRY RUN — no uploads or DB writes\n");
  }

  if (args.products) await importProducts(supabase);
  if (args.logos) await importLogos(supabase);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});

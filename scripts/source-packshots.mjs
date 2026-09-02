#!/usr/bin/env node
/**
 * Source official product photos for one brand from that brand's own Shopify catalog.
 *
 * Most K-beauty and DTC houses run Shopify and expose `/products.json`, which is the
 * brand's own feed of its own photography — the right source for a store being sold to
 * a client (DECISIONS: no competitor imagery). Non-Shopify houses (L'Oréal, luxury
 * fragrance) need the Playwright + JSON-LD route instead; this script skips them
 * cleanly rather than guessing.
 *
 *   node scripts/source-packshots.mjs --brand cosrx --domain cosrx.com
 *   node scripts/source-packshots.mjs --brand anua --domain anua.com --dry-run
 *   node scripts/source-packshots.mjs --brand essence --domain essence.eu --limit 20
 *
 * Writes normalized 1200x1500 WebP to public/products/<slug>/1.webp and a staging
 * manifest to scripts/data/packshot-staging/<brand>.json. Staging keeps parallel runs
 * from clobbering each other's writes to product-images.json; merge with
 *
 *   node scripts/merge-packshots.mjs
 *
 * MATCHING IS DELIBERATELY STRICT. A wrong photo on a product page is worse than no
 * photo: it is a misrepresentation the owner would have to answer for. Every skip is
 * recorded with its reason so a human can review what was left behind.
 */
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { repoRoot } from "./lib/load-env.mjs";
import { normalizePackshotBuffer } from "./normalize-product-images.mjs";

const CATALOG_PATH = join(repoRoot, "scripts/data/jala-catalog.json");
const MANIFEST_PATH = join(
  repoRoot,
  "src/features/catalog/assets/product-images.json",
);
const STAGING_DIR = join(repoRoot, "scripts/data/packshot-staging");
const PRODUCTS_DIR = join(repoRoot, "public/products");

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function arg(name, fallback = null) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith("--")
    ? process.argv[i + 1]
    : fallback;
}
const has = (name) => process.argv.includes(`--${name}`);

const BRAND = arg("brand");
const DOMAIN = arg("domain");
const LIMIT = Number(arg("limit", "0")) || Infinity;
const DRY_RUN = has("dry-run");
const DELAY_MS = Number(arg("delay", "400"));

if (!BRAND || !DOMAIN) {
  console.error(
    "usage: node scripts/source-packshots.mjs --brand <slug> --domain <official-domain> [--dry-run] [--limit N]",
  );
  process.exit(1);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------------------------------------------------------------- matching */

/** Size/volume tokens: they vary between a brand's own market feeds. */
const SIZE = /\b\d+(?:[.,]\d+)?\s?(?:ml|l|g|kg|mg|oz|fl\.?\s?oz|gr|gm|pcs?)\b/g;
/**
 * Grammar and boilerplate only. Words like set / kit / mini / refill / capsule stay:
 * they are what separates a full-size jar from a 10ml freebie, and stripping them is
 * how a first dry run matched "PDRN Pink Hyaluronic Cream" to "[GIFT] … 10ml".
 */
const NOISE =
  /\b(?:the|a|an|and|with|for|of|by|in|new|original|official|authentic)\b/g;

/** Titles that aren't the product at all: freebies, testers, samples. */
const NOT_A_PRODUCT =
  /\[gift\]|\bfree gift\b|\bgift with\b|\bsample\b|\btester\b|\bdeluxe mini\b|\bgiveaway\b/i;

const UK_US = [
  [/\bcolour\b/g, "color"],
  [/\bmoisturising\b/g, "moisturizing"],
  [/\bmoisturiser\b/g, "moisturizer"],
  [/\brevitalising\b/g, "revitalizing"],
  [/\bbrightening\b/g, "brightening"],
  [/\bfibre\b/g, "fiber"],
];

function normalizeTitle(raw, brandName) {
  let s = raw
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/&amp;/g, "&")
    .replace(/[’']/g, "");
  for (const [re, to] of UK_US) s = s.replace(re, to);
  // Strip the brand's own name — feeds are inconsistent about repeating it.
  const brandTokens = brandName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter((t) => t.length > 2);
  s = s.replace(SIZE, " ");
  s = s.replace(/[^a-z0-9+]+/g, " ");
  for (const token of brandTokens) {
    s = s.replace(new RegExp(`\\b${token}\\b`, "g"), " ");
  }
  s = s.replace(NOISE, " ");
  return s.replace(/\s+/g, " ").trim();
}

/**
 * Crude suffix stemmer. Brands reorder and re-inflect their own titles between
 * markets — "Capsule Foam Cleanser" and "Capsule Cleansing Foam" are one product —
 * so compare stems rather than words. Short tokens are left alone.
 */
function stem(token) {
  if (token.length < 5) return token;
  return token.replace(/(?:ing|ers|er|ed|es|s)$/, "");
}

const tokenSet = (s) =>
  new Set(
    s
      .split(" ")
      .filter((t) => t.length > 1)
      .map(stem),
  );

/** Fragrance concentration — an EDT is a different product from an EDP. */
function concentration(raw) {
  const s = raw.toLowerCase();
  if (/\beau de parfum\b|\bedp\b/.test(s)) return "edp";
  if (/\beau de toilette\b|\bedt\b/.test(s)) return "edt";
  if (/\beau de cologne\b|\bedc\b/.test(s)) return "edc";
  if (/\bparfum\b|\bextrait\b/.test(s)) return "parfum";
  if (/\bbody mist\b|\bfragrance mist\b|\bhair mist\b/.test(s)) return "mist";
  return null;
}

/** Gender, read from the title and the source URL (`/men/`, `/pour-homme/`). */
function gender(raw, url = "") {
  const s = `${raw} ${url}`.toLowerCase();
  const men = /\bfor men\b|\bmen'?s\b|\bpour homme\b|\bhomme\b|\/men\b/.test(s);
  const women =
    /\bfor women\b|\bwomen'?s\b|\bpour femme\b|\bfemme\b|\/women\b/.test(s);
  if (men && !women) return "men";
  if (women && !men) return "women";
  return null;
}

/**
 * Naming variants brands genuinely use for one product. Deliberately tiny: every pair
 * here is a rewording, never a different active or a different claim. "lifting" and
 * "reviving" are NOT here — those name two different eye creams.
 */
const SYNONYMS = [
  ["clear", "clarify"],
  ["night", "overnight"],
];
const isSynonym = (x, y) =>
  SYNONYMS.some(([p, q]) => (x === p && y === q) || (x === q && y === p));

/**
 * Accept only when both titles describe the same product.
 *
 * A percentage-overlap threshold looked fine and wasn't: at 80% it accepted
 * "Deep Lifting Peptide Eye Cream" ↔ "Deep Reviving Peptide Eye Cream" and
 * "Red Acne Body Peeling Shot" ↔ "Red Body Peeling Shot Cleanser", because it only
 * counted mismatches instead of reading them. The shape of the mismatch is what
 * matters:
 *
 *   - One title is a subset of the other with at most one extra word — a descriptor
 *     one market prints and another doesn't ("Vita Coating Mask" / "…Sheet Mask").
 *     Safe.
 *   - Both sides carry a word the other lacks — two products, unless the pair is a
 *     known rewording ("Clear Toner" / "Clarifying Toner"). Otherwise rejected.
 *
 * A missing photo costs a nicer-looking page. A wrong photo is a misrepresentation
 * the owner has to answer for, so ambiguity always loses.
 */
function isMatch(ours, theirs) {
  if (NOT_A_PRODUCT.test(theirs.raw)) return false;

  const a = tokenSet(ours.norm);
  const b = tokenSet(theirs.norm);
  if (a.size === 0 || b.size === 0) return false;

  const shared = [...a].filter((t) => b.has(t));
  if (shared.length < 2) return false;

  const extraOurs = [...a].filter((t) => !b.has(t));
  const extraTheirs = [...b].filter((t) => !a.has(t));

  if (extraOurs.length === 0 || extraTheirs.length === 0) {
    if (Math.max(extraOurs.length, extraTheirs.length) > 1) return false;
  } else if (
    extraOurs.length !== 1 ||
    extraTheirs.length !== 1 ||
    !isSynonym(extraOurs[0], extraTheirs[0])
  ) {
    return false;
  }

  // Fragrance guards: never cross a concentration or a gender line.
  const cOurs = concentration(ours.raw);
  const cTheirs = concentration(theirs.raw);
  if (cOurs && cTheirs && cOurs !== cTheirs) return false;
  if ((cOurs || cTheirs) && cOurs !== cTheirs) return false;

  const gOurs = gender(ours.raw, ours.category ?? "");
  const gTheirs = gender(theirs.raw, theirs.url ?? "");
  if (gOurs && gTheirs && gOurs !== gTheirs) return false;

  return true;
}

/* ------------------------------------------------------------------ source */

async function fetchShopifyCatalog(domain) {
  const products = [];
  for (let page = 1; page <= 20; page += 1) {
    const url = `https://${domain}/products.json?limit=250&page=${page}`;
    const res = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "application/json" },
      redirect: "follow",
    });
    if (!res.ok) {
      if (page === 1) {
        throw new Error(`${domain} /products.json -> HTTP ${res.status}`);
      }
      break;
    }
    const contentType = res.headers.get("content-type") ?? "";
    if (!contentType.includes("json")) {
      throw new Error(`${domain} /products.json returned ${contentType}`);
    }
    const body = await res.json();
    const batch = body.products ?? [];
    products.push(...batch);
    if (batch.length < 250) break;
    await sleep(DELAY_MS);
  }
  return products;
}

/** Reject HTML challenge pages and thumbnails posing as packshots. */
async function downloadImage(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "image/*,*/*" },
    redirect: "follow",
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const type = res.headers.get("content-type") ?? "";
  if (!type.startsWith("image/")) throw new Error(`content-type ${type}`);
  const buffer = Buffer.from(await res.arrayBuffer());
  if (buffer.length < 8_000) throw new Error(`only ${buffer.length} bytes`);
  return buffer;
}

/* -------------------------------------------------------------------- main */

async function main() {
  const catalog = JSON.parse(await readFile(CATALOG_PATH, "utf8"));
  const manifest = JSON.parse(await readFile(MANIFEST_PATH, "utf8"));
  // The 28 K-beauty brands from supabase/seed.sql predate the import and aren't in
  // catalog.brands, but their products are — fall back to a name from the slug.
  const brand = catalog.brands.find((b) => b.slug === BRAND) ?? {
    slug: BRAND,
    nameEn: BRAND.replace(/-/g, " "),
  };

  const wanted = catalog.products
    .filter((p) => p.brandSlug === BRAND)
    .filter((p) => !manifest[p.slug])
    .filter((p) => !existsSync(join(PRODUCTS_DIR, p.slug, "1.webp")))
    .slice(0, LIMIT);

  console.log(`${brand.nameEn}: ${wanted.length} products need a photo`);
  if (wanted.length === 0) return;

  console.log(`fetching https://${DOMAIN}/products.json …`);
  const theirs = await fetchShopifyCatalog(DOMAIN);
  console.log(`  ${theirs.length} products in the official feed`);
  if (theirs.length === 0) throw new Error("empty feed");

  const indexed = theirs.map((p) => ({
    raw: p.title,
    norm: normalizeTitle(p.title, brand.nameEn),
    url: `https://${DOMAIN}/products/${p.handle}`,
    image: p.images?.[0]?.src ?? null,
  }));

  const results = { brand: BRAND, domain: DOMAIN, matched: [], skipped: [] };

  for (const product of wanted) {
    const ours = {
      raw: product.nameEn,
      norm: normalizeTitle(product.nameEn, brand.nameEn),
      category: product.categorySlug,
    };
    const hits = indexed.filter((t) => t.image && isMatch(ours, t));

    if (hits.length === 0) {
      results.skipped.push({ slug: product.slug, reason: "no match" });
      continue;
    }
    if (hits.length > 1) {
      // Ambiguity is a skip, never a coin flip.
      results.skipped.push({
        slug: product.slug,
        reason: `ambiguous (${hits.length} candidates)`,
        candidates: hits.slice(0, 3).map((h) => h.raw),
      });
      continue;
    }

    const hit = hits[0];
    if (DRY_RUN) {
      console.log(`  MATCH ${product.nameEn}\n           <- ${hit.raw}`);
      results.matched.push({ slug: product.slug, title: hit.raw, url: hit.url });
      continue;
    }

    try {
      const raw = await downloadImage(hit.image);
      const { data } = await normalizePackshotBuffer(raw, { trim: true });
      const dir = join(PRODUCTS_DIR, product.slug);
      await mkdir(dir, { recursive: true });
      await writeFile(join(dir, "1.webp"), data);
      results.matched.push({
        slug: product.slug,
        path: `/products/${product.slug}/1.webp`,
        sourceUrl: hit.image,
        sourcePage: hit.url,
        retrievedAt: new Date().toISOString().slice(0, 10),
        status: "ok",
        notes: `official ${DOMAIN} packshot; matched "${hit.raw}"`,
      });
      console.log(`  OK    ${product.slug}`);
    } catch (error) {
      results.skipped.push({
        slug: product.slug,
        reason: `download failed: ${error.message}`,
      });
      console.log(`  FAIL  ${product.slug} — ${error.message}`);
    }
    await sleep(DELAY_MS);
  }

  await mkdir(STAGING_DIR, { recursive: true });
  await writeFile(
    join(STAGING_DIR, `${BRAND}.json`),
    JSON.stringify(results, null, 2) + "\n",
  );

  console.log(
    `\n${brand.nameEn}: ${results.matched.length} matched, ${results.skipped.length} skipped`,
  );
  console.log(`staged -> scripts/data/packshot-staging/${BRAND}.json`);
  if (!DRY_RUN && results.matched.length > 0) {
    console.log("merge with: node scripts/merge-packshots.mjs");
  }
}

main().catch((error) => {
  console.error(`\n${error.message}`);
  process.exit(1);
});

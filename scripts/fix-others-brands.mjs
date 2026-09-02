#!/usr/bin/env node
/**
 * Repair the catch-all "others" brand bucket in scripts/data/jala-catalog.json.
 *
 * The Havenly import bucketed a product into `others` whenever its vendor was the
 * generic house vendor and its brand wasn't in the transform's known-brand list. Two
 * kinds of rows ended up there:
 *
 *   1. Real brands the list was missing (Eucerin, Embryolisse, SheaMoisture, Tatcha,
 *      ACURE, Bobbi Brown, Ariana Grande) — those get added as real brands and moved.
 *   2. Genuinely un-branded stock — multi-brand bundles, kits, a makeup bag, a satin
 *      set. Those stay in the bucket, which the storefront renders with NO brand line
 *      (`isUnbrandedBrand` in src/features/catalog/house-brand.ts). "Others" is never
 *      shown to a customer.
 *
 * It also rewrites the templated descriptions: every bucketed row shipped copy that
 * literally read "Others's body moisturizer …" in EN and "… من Others" in AR, and a
 * few rows got the wrong product-type template entirely (a fragrance described as a
 * face mist). DESC_OVERRIDES carries hand-written bilingual copy for those.
 *
 * Catalog-only — this writes no database. Run scripts/reconcile-catalog.mjs afterwards
 * to push the result to Supabase.
 *
 * Usage:
 *   node scripts/fix-others-brands.mjs --dry-run
 *   node scripts/fix-others-brands.mjs --apply
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { repoRoot } from "./lib/load-env.mjs";

const CATALOG_PATH = join(repoRoot, "scripts/data/jala-catalog.json");
const REPORT_PATH = join(repoRoot, "docs/others-brand-fix-report.json");

/** Pre-seeded in supabase/seed.sql — valid targets that aren't in catalog.brands. */
const SEED_BRAND_SLUGS = new Set([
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
]);

/**
 * Real brands the Havenly transform's list was missing. Names are English-only and use
 * each house's own styling (owner rule: brand and product names stay English).
 */
const NEW_BRANDS = [
  { slug: "eucerin", nameEn: "Eucerin" },
  { slug: "embryolisse", nameEn: "Embryolisse" },
  { slug: "sheamoisture", nameEn: "SheaMoisture" },
  { slug: "tatcha", nameEn: "Tatcha" },
  { slug: "acure", nameEn: "ACURE" },
  { slug: "bobbi-brown", nameEn: "Bobbi Brown" },
  { slug: "ariana-grande", nameEn: "Ariana Grande" },
];

/** Verified slug → brandSlug (overrides prefix matching). */
const MANUAL_MAP = {
  "eucerin-roughness-relief-body-lotion-unscented-body-lotion": "eucerin",
  "embryolisse-lait-creme-concentre-daily-face-and-body-cream": "embryolisse",
  // SheaMoisture's "Manuka Honey & Yogurt Hydrate + Repair" line.
  "manuka-shea-moisture": "sheamoisture",
  "sheamoisture-jamaican-black-castor": "sheamoisture",
  "tatcha-the-silk-serum": "tatcha",
  "acure-brightening-facial-scrub": "acure",
  "bobbi-brown-vitamin-enriched-face-base": "bobbi-brown",
  "ariana-grande-ari-eau-de-parfum-spray": "ariana-grande",
  "theyre-real-lengthening-mascara": "benefit-cosmetics",
  "axis-y-complete-no-stress-physical-sunscreen-spf50-pa": "axis-y",
  "the-retinol-0-5-oil-20ml": "the-ordinary",
  "the-green-bundle": "the-ordinary",
  "liquid-lip-fix": "mo-barcelona",
  "retro-matte-lipstick": "mo-barcelona",
  "haus-labs-by-lady-gaga-color-fuse-blush": "haus-labs",
  "loreal-paris-true-match-nude-plumping-tinted-serum": "lore-al-paris",
  "kiko-lip-volume": "kiko",
  "charlotte-tillbury-flawless-filter": "charlotte-tilbury",
  "champagne-toast-fine-fragrance-mist-236ml": "bath-body-works",
  "lancome-idole-mini-set-eau-de-parfum-5ml-lash-idole-mascara-2-5ml":
    "lanco-me",
  "laroche-uvmune-400-tinted-fluid-spf50": "la-roche-posay",
  "revolution-reloaded-palette-iconic-3-0": "revolution",
  "makeup-revolution-reloaded-palette-fundamental": "revolution",
  "makeup-revolution-reloaded-provocative": "revolution",
  "makeup-revolution-bright-light-highlighter": "revolution",
  "badgal-bounce-fuller-fluffier-volumizing-mascara": "benefit-cosmetics",
  "vanilla-28-all-over-body-spray": "kayali",
  "centella-tone-brightening-boosting-toner": "skin1004",
  "charlottes-magic-serum-crystal-elixir": "charlotte-tilbury",
  "the-prisme-libre-blush-perfecto-mini-lip-balm-kit-o-set": "givenchy",
  "delicia-drench™-body-butter": "sol-de-janeiro",
  "make-up-for-ever-artist-color-pencil-magic-minis-set": "make-up-for-ever",
  "make-up-for-ever-primer-pore-minimizer": "make-up-for-ever",
  "tower-28-shineon-lip-jelly": "tower28",
  "mielle-organics-rosemary-mint-strengthening-hair-masque": "mielle",
  "fenty-killawatt-freestyle-highlighter-wattabrat": "fenty-beauty",
  "milk-lip-cheek-cream-blush-stick-lip-color": "milk",
  "olehenriksen-pout-preserve-hydrating-peptide-lip-treatment": "ole-henriksen",
};

/**
 * Un-branded stock that stays in the bucket. The storefront hides the brand line for
 * these, so the copy below must not name a brand either.
 */
const UNBRANDED_SLUGS = new Set([
  "cute-bow-quilted-makeup-bag",
  "glow-and-grip-bundle-1st-edition",
  "pocket-glow-mini-bundle",
  "k-beauty-glow-minis-bundle",
  "glow-and-gripe-bundle-shimmer-edition",
  "the-youth-system™-6-piece-minis-kit",
  "hair-repair-serum",
  "snail-glow-duo",
  "satin-set-1",
  "all-about-snail-kit-4-step",
]);

/**
 * Hand-written bilingual copy. Needed either because the row is un-branded (no brand
 * name to substitute) or because the import picked the wrong product-type template —
 * an eau de parfum described as a face mist, a face base described as a brow product.
 */
const DESC_OVERRIDES = {
  "cute-bow-quilted-makeup-bag": {
    en: "A quilted makeup bag with a bow — simple, practical, keeps your essentials in one place.",
    ar: "شنطة مكياج مبطّنة بفيونكة — بسيطة وعملية وتلمّ أساسياتك في مكان واحد.",
  },
  "glow-and-grip-bundle-1st-edition": {
    en: "A curated bundle — the pieces are picked to work together (details per item inside).",
    ar: "باقة مختارة — القطع متكاملة مع بعضها (تفاصيل كل قطعة جوّه).",
  },
  "glow-and-gripe-bundle-shimmer-edition": {
    en: "A curated bundle — the pieces are picked to work together (details per item inside).",
    ar: "باقة مختارة — القطع متكاملة مع بعضها (تفاصيل كل قطعة جوّه).",
  },
  "pocket-glow-mini-bundle": {
    en: "A pocket-size bundle — a full look in minis you can carry anywhere.",
    ar: "باقة بحجم الجيب — لوك كامل بأحجام ميني تنفع تتنقل معاكي في أي مكان.",
  },
  "k-beauty-glow-minis-bundle": {
    en: "A bundle of complementary K-beauty minis in one box.",
    ar: "باقة تجمع منتجات كيّه بيوتي متكاملة بأحجام ميني في علبة واحدة.",
  },
  "the-youth-system™-6-piece-minis-kit": {
    en: "A six-piece minis kit — a full routine in travel sizes.",
    ar: "كيت من 6 قطع ميني — روتين كامل بأحجام سفر.",
  },
  "hair-repair-serum": {
    en: "A lightweight honey-infused hair serum that smooths ends and calms frizz.",
    ar: "سيروم شعر خفيف بخلاصة العسل ينعّم الأطراف ويهدّي الهيشان.",
  },
  "snail-glow-duo": {
    en: "A two-piece snail-mucin duo — cleanse and treat in one box.",
    ar: "ديو من قطعتين بخلاصة الحلزون — تنظيف وعناية في علبة واحدة.",
  },
  "satin-set-1": {
    en: "A satin set — gentle on hair and skin while you sleep.",
    ar: "سِت ساتان — لطيف على الشعر والبشرة وإنتي نايمة.",
  },
  "all-about-snail-kit-4-step": {
    en: "A four-step snail-mucin routine kit in one box.",
    ar: "كيت من 4 خطوات بخلاصة الحلزون في علبة واحدة.",
  },
  "eucerin-roughness-relief-body-lotion-unscented-body-lotion": {
    en: "A body moisturizer from Eucerin that keeps rough, dry skin soft without a greasy film.",
    ar: "مرطب جسم من Eucerin يسيب البشرة الخشنة ناعمة من غير ملمس دهني.",
  },
  "embryolisse-lait-creme-concentre-daily-face-and-body-cream": {
    en: "A daily face-and-body cream from Embryolisse that hydrates and softens in one step.",
    ar: "كريم يومي للوجه والجسم من Embryolisse يرطب وينعّم في خطوة واحدة.",
  },
  "manuka-shea-moisture": {
    en: "A honey-and-yogurt body moisturizer from SheaMoisture that keeps skin soft without a greasy film.",
    ar: "مرطب جسم بالعسل والزبادي من SheaMoisture يسيب البشرة ناعمة من غير ملمس دهني.",
  },
  "sheamoisture-jamaican-black-castor": {
    en: "A treatment masque from SheaMoisture with Jamaican black castor oil — deep weekly care for softer, stronger-looking hair.",
    ar: "ماسك علاجي من SheaMoisture بزيت الخروع الأسود الجامايكي — عناية عميقة أسبوعية لشعر أنعم وأقوى.",
  },
  "tatcha-the-silk-serum": {
    en: "A silky serum from Tatcha that absorbs fast and layers easily under moisturizer, day or night.",
    ar: "سيروم حريري من Tatcha سريع الامتصاص ويتحط بسهولة تحت المرطب صباحًا أو مساءً.",
  },
  "acure-brightening-facial-scrub": {
    en: "A gentle facial scrub from ACURE that polishes away dull surface skin and leaves texture smoother.",
    ar: "مقشر للوجه من ACURE يشيل الطبقة الباهتة برفق ويسيب البشرة أنعم ملمسًا.",
  },
  "bobbi-brown-vitamin-enriched-face-base": {
    en: "A rich moisturizer-and-primer in one from Bobbi Brown that hydrates and preps skin so makeup sits smoothly.",
    ar: "مرطب وبرايمر في منتج واحد من Bobbi Brown يرطب البشرة ويجهّزها عشان المكياج يمشي عليها بسلاسة.",
  },
  "ariana-grande-ari-eau-de-parfum-spray": {
    en: "An eau de parfum from Ariana Grande — a sweet floral-fruity spray with a soft, lasting trail.",
    ar: "او دو بارفان من Ariana Grande — رشة زهرية فاكهية حلوة بأثر ناعم وثابت.",
  },
};

const apply = process.argv.includes("--apply");
const dryRun = !apply || process.argv.includes("--dry-run");

function norm(s) {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function buildBrandIndex(catalog) {
  const brands = new Map();
  for (const b of catalog.brands) brands.set(b.slug, b);
  for (const slug of SEED_BRAND_SLUGS) {
    if (!brands.has(slug)) brands.set(slug, { slug, nameEn: slug });
  }
  const bySlugLen = [...brands.keys()].sort((a, b) => b.length - a.length);
  return { brands, bySlugLen };
}

function resolveBrand(product, index) {
  if (UNBRANDED_SLUGS.has(product.slug)) {
    return {
      action: "unbranded",
      reason: "no brand owner — bundle or accessory",
    };
  }
  const manual = MANUAL_MAP[product.slug];
  if (manual) {
    if (!index.brands.has(manual)) {
      return {
        action: "unresolved",
        reason: `manual target ${manual} not in brands`,
      };
    }
    return { action: "move", brandSlug: manual, reason: "manual map" };
  }
  for (const brandSlug of index.bySlugLen) {
    if (brandSlug === "others") continue;
    if (
      product.slug.startsWith(`${brandSlug}-`) ||
      product.slug === brandSlug
    ) {
      return { action: "move", brandSlug, reason: "slug prefix" };
    }
  }
  const name = norm(product.nameEn);
  for (const [brandSlug, brand] of index.brands) {
    if (brandSlug === "others") continue;
    const bn = norm(brand.nameEn);
    if (bn.length >= 3 && name.startsWith(bn)) {
      return { action: "move", brandSlug, reason: "name prefix" };
    }
  }
  return { action: "unresolved", reason: "no confident match" };
}

/**
 * Hand-written copy where we have it, otherwise the brand name substituted into the
 * row's own template. Never borrow a sibling's copy: siblings share a brand but not a
 * product type, and a body-lotion sentence on a hair masque is worse than a bland one.
 */
function rebrandDescriptions(product, brand) {
  const override = DESC_OVERRIDES[product.slug];
  if (override) return { shortDescEn: override.en, shortDescAr: override.ar };
  // Bare token only, so "Others's serum" becomes "<Brand>'s serum".
  const sub = (s) => s?.replace(/Others/g, brand.nameEn) ?? null;
  return {
    shortDescEn: sub(product.shortDescEn),
    shortDescAr: sub(product.shortDescAr),
  };
}

function main() {
  const catalog = JSON.parse(readFileSync(CATALOG_PATH, "utf8"));

  const addedBrands = NEW_BRANDS.filter(
    (nb) => !catalog.brands.some((b) => b.slug === nb.slug),
  ).map((nb) => ({
    slug: nb.slug,
    nameEn: nb.nameEn,
    featured: false,
    verified: false,
    active: true,
    sortOrder: 100,
    searchAliases: [],
    productCount: 0,
  }));
  if (!dryRun) catalog.brands.push(...addedBrands);

  const index = buildBrandIndex({
    ...catalog,
    brands: [...catalog.brands, ...addedBrands],
  });
  // Rows still in the bucket plus rows a previous run already moved — re-running must
  // converge on the same catalog rather than only ever fixing what's left.
  const others = catalog.products.filter(
    (p) =>
      p.brandSlug === "others" ||
      UNBRANDED_SLUGS.has(p.slug) ||
      MANUAL_MAP[p.slug] !== undefined,
  );

  const report = {
    generatedAt: new Date().toISOString(),
    apply: !dryRun,
    addedBrands: addedBrands.map((b) => b.slug),
    moves: [],
    unbranded: [],
    unresolved: [],
  };

  for (const product of others) {
    const res = resolveBrand(product, index);

    if (res.action === "unbranded") {
      const override = DESC_OVERRIDES[product.slug];
      const entry = {
        slug: product.slug,
        nameEn: product.nameEn,
        reason: res.reason,
        shortDescEn: override?.en ?? product.shortDescEn,
        shortDescAr: override?.ar ?? product.shortDescAr,
      };
      report.unbranded.push(entry);
      if (!dryRun && override) {
        product.shortDescEn = override.en;
        product.shortDescAr = override.ar;
      }
      continue;
    }

    if (res.action === "unresolved") {
      report.unresolved.push({
        slug: product.slug,
        nameEn: product.nameEn,
        reason: res.reason,
      });
      continue;
    }

    const brand = index.brands.get(res.brandSlug);
    const desc = rebrandDescriptions(product, brand);
    report.moves.push({
      slug: product.slug,
      nameEn: product.nameEn,
      from: "others",
      brandSlug: res.brandSlug,
      brandName: brand.nameEn,
      reason: res.reason,
      shortDescEn: desc.shortDescEn,
      shortDescAr: desc.shortDescAr,
    });
    if (!dryRun) {
      product.brandSlug = res.brandSlug;
      product.shortDescEn = desc.shortDescEn;
      product.shortDescAr = desc.shortDescAr;
    }
  }

  // Keep productCount honest so the reconcile/seed paths and the admin agree.
  if (!dryRun) {
    const counts = new Map();
    for (const p of catalog.products) {
      counts.set(p.brandSlug, (counts.get(p.brandSlug) ?? 0) + 1);
    }
    for (const b of catalog.brands) b.productCount = counts.get(b.slug) ?? 0;
  }

  writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2) + "\n");

  console.log(`Others products: ${others.length}`);
  console.log(
    `  → new brands: ${report.addedBrands.length} ${report.addedBrands.join(", ")}`,
  );
  console.log(`  → move:       ${report.moves.length}`);
  console.log(`  → unbranded:  ${report.unbranded.length}`);
  console.log(`  → unresolved: ${report.unresolved.length}`);
  console.log(`Report: ${REPORT_PATH}\n`);

  for (const m of report.moves) {
    console.log(`MOVE   ${m.slug}  others → ${m.brandSlug}  (${m.reason})`);
  }
  for (const u of report.unbranded) {
    console.log(`KEEP   ${u.slug}  — un-branded, brand line hidden`);
  }
  for (const u of report.unresolved) {
    console.log(`???    ${u.slug}  — ${u.reason}`);
  }

  if (dryRun) {
    console.log(
      "\nDry run — catalog unchanged. Re-run with --apply to write it.",
    );
    return;
  }

  writeFileSync(CATALOG_PATH, JSON.stringify(catalog, null, 2) + "\n");
  console.log(`\nUpdated ${CATALOG_PATH}`);
  console.log(
    "Next: node scripts/reconcile-catalog.mjs --apply  (pushes this to Supabase)",
  );
}

main();

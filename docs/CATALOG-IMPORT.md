# Catalog import — competitor-matched assortment (2026-09-01)

## What this is

`scripts/data/jala-catalog.json` + `scripts/seed-catalog.mjs` load a full market assortment
(3486 products, 6270 variants, 256 new brands) into the JALA database,
priced **50 EGP under the source store** per the owner's instruction.

## Provenance & content rules (read before reselling this claim)

- Source: the public product feed of havenlycosmetics.com. Only **factual data** was taken:
  product names, brand names, variant labels, prices, availability, and collection placement.
  Facts are not copyrightable.
- **No source text**: every short description and how-to (EN + AR) is original JALA copy,
  generated from each product's facts (brand, product kind, variant labels). Long descriptions
  and ingredient lists are left empty — fill per product in the admin when needed.
- **No source images**: product photos and brand logos come only from our official-source
  pipeline (brand-owned assets, provenance recorded in the manifests) or admin uploads. The
  catalog ships without photos; the storefront renders its placeholder until images land.
- Copy makes no medical/therapeutic claims (BRIEF §9) and asserts nothing (concentration,
  ingredients, effects) that isn't in the product's own name.

## Pricing rule

- `our price = source price − 50 EGP`, applied per variant.
- Where the source has its own strike-through price, ours = source strike-through − 50
  (kept only if still above our selling price).
- Floor: never below 50% of source (rounded up to a 5). **29 cheap variants hit the
  floor** — review them in Admin → Products → Bulk price & stock:

| product (slug) | variant | source EGP | ours EGP |
|---|---|---:|---:|
| essence-soft-contouring-lipliner | 11 - sucker for grey | 85 | 45 |
| farmstay-visible-difference-mask-sheet-pearl | Single Sheet Mask | 99 | 50 |
| farmstay-visible-difference-mask-sheet-aloe | Single Sheet Mask | 99 | 50 |
| farmstay-visible-difference-mask-sheet-acerola | Single Sheet Mask | 99 | 50 |
| farmstay-visible-difference-snail-mask-sheet | Single sheet mask | 99 | 50 |
| farmstay-visible-difference-mask-sheet-green-tea-seed | Single sheet mask | 99 | 50 |
| purederm-deep-purifying-black-o2-bubble-mask-charcoal | Single Sheet Mask | 99 | 50 |
| purederm-deep-purifying-black-o2-bubble-mask-volcanic | Single Sheet Mask | 99 | 50 |
| purederm-deep-purifying-yellow-o2-bubble-mask-turmeric | Single Sheet Mask | 99 | 50 |
| purederm-deep-purifying-green-o2-bubble-mask-green-tea | Single Sheet Mask | 99 | 50 |
| purederm-deep-purifying-pink-o2-bubble-mask-peach | Single Sheet Mask | 99 | 50 |
| farmstay-real-tea-tree-essence-mask | Single Sheet Mask | 99 | 50 |
| farmstay-real-calamansi-essence-mask | Single Sheet Mask | 99 | 50 |
| farmstay-real-avocado-essence-mask | Single Sheet Mask | 99 | 50 |
| farmstay-real-manuka-honey-essence-mask | Single Sheet Mask | 99 | 50 |
| farmstay-real-blueberry-essence-mask | Single Sheet Mask | 99 | 50 |
| farmstay-real-oatmeal-essence-mask | Single Sheet Mask | 99 | 50 |
| farmstay-real-lychee-essence-mask | Single Sheet Mask | 99 | 50 |
| farmstay-real-peach-essence-mask | Single Sheet Mask | 99 | 50 |
| farmstay-real-tomato-essence-mask | Single Sheet Mask | 99 | 50 |
| farmstay-real-shea-butter-essence-mask | Single Sheet Mask | 99 | 50 |
| farmstay-real-mango-essence-mask | Single Sheet Mask | 99 | 50 |
| farmstay-real-bamboo-essence-mask | Single Sheet Mask | 99 | 50 |
| farmstay-real-carrot-essence-mask | Single sheet mask | 99 | 50 |
| farmstay-real-aloe-vera-essence-mask | Single Sheet Mask | 99 | 50 |
| farmstay-real-olive-essence-mask | Single Sheet Mask | 99 | 50 |
| farmstay-real-coconut-essence-mask | Single Sheet Mask | 99 | 50 |
| momento-after-sun-aloe-vera-gel | 100 ml | 65 | 35 |
| braes-scalp-massager | Default Title | 99 | 50 |

## Stock & visibility

- In-stock variants seeded with `stock_qty = 20` (placeholder — set real counts in bulk editor).
- Products with no purchasable variant at the source (1616 of them) are seeded
  **inactive** so the store never shows a dead catalog; activate on restock.
- 446 products flagged `best_seller` (from the source's best-seller collections).

## Categories added

Fragrance (For Her / For Him / Unisex / Mists), Makeup children (Face / Eye / Lip / Sets &
Palettes / Brushes & Tools / Nails), Hair children (Shampoo & Conditioner / Treatments / Color /
Styling), Body children (Moisturizers / Bath / Deodorants / Tanning / Oral Care), Skincare
(Sets / Devices). Products per category:

- face-makeup: 432
- eye-makeup: 280
- lip-makeup: 279
- fragrance-women: 244
- fragrance-unisex: 238
- serum: 225
- makeup-sets: 210
- fragrance-mists: 161
- hair-treatment: 138
- makeup: 113
- mask: 111
- moisturizer: 110
- body-care: 105
- skincare: 104
- eye-lip: 100
- sun-care: 98
- hair-color: 91
- cleanser: 91
- fragrance-men: 76
- toner: 68
- hair-wash: 62
- body-bath: 39
- body-sun: 34
- hair-styling: 16
- makeup-tools: 15
- skincare-sets: 15
- skincare-devices: 15
- deodorants: 8
- oral-care: 6
- nails: 2

("makeup"/"skincare" rows are parent-level placements where no child could be determined —
recategorize freely in the admin.)

## Brands

256 new brands created with `verified = false` (review names in Admin → Brands).
Top by product count: SHEGLAM (111), Charlotte Tilbury (109), L'Oréal Paris (91), essence (82), Others (79), Sephora (78), Huda Beauty (78), Soul And More (66), Victoria's Secret (64), Fenty Beauty (63), Sol de Janeiro (57), e.l.f. (57), Benefit Cosmetics (56), NYX Professional Makeup (56), KAYALI (56).
Existing JALA brands were matched by name and reused. Logos: official-source pipeline, top
brands first; tiles fall back to a monogram until then.

## Excluded (46 items, deliberate)

- The source store's own merch (sticker sheets, "Havenly Favourites" kits, random-gift items,
  branded cases/bottles) — a competitor's house-branded goods JALA cannot source.
- Ingestible supplements (collagen jellies/sachets, gripe water) — claims/regulatory territory
  the brief avoids.

Full list:

- Havenly random gift (merch-title)
- Havenly Random Sticker template (merch-title)
- Huda Beauty Lip Mousse Case (merch-title)
- Godly Pride The Mystery Glow Bag (merch-title)
- Aliona Limited Edition Box (merch-title)
- Snap On Lip Case MagSafe Lip Holder (merch-title)
- Havenly Favourites The IT Girl Kit (merch-title)
- Havenly Favourites Golden Glow Kit (merch-title)
- BOTO BEAUTY SECRET POMEGRANATE COLLAGEN (Per sachet) (ingestible-supplement)
- FOODOLOGY Coleology Cutting Stick Jelly Pomegranate (Per sachet) (ingestible-supplement)
- BOTO Pomegranate Concentrate with Collagen (Per sachet) (ingestible-supplement)
- Havenly Favourites Skin Recovery Kit (merch-title)
- Havenly Favourites Soft Glam Bundle (merch-title)
- Havenly Favourites Bubble & Blush (merch-title)
- Havenly Favourites K-Mini Glow Set (merch-title)
- Ramadan sticker sheet (merch-title)
- Skincare Girl Era Sticker Sheet (merch-title)
- Rhode Girl Lifestyle Sticker sheet (merch-title)
- Pink Lifestyle Girl Sticker Sheet (merch-title)
- Makeup Lover Girl Sticker Sheet (merch-title)
- Pink Mood Girl Sticker Sheet (merch-title)
- HUDA BEAUTY WATER BOTTLE GWP (merch-title)
- Medicube Pink PDRN Collagen Glow Jelly Mist Serum (ingestible-supplement)
- Havenly Pink Winter Vibes Sticker Sheet (merch-title)
- Mommy’s Bliss Gripe Water Night Time (merch-title)
- Rhode Lemon & Summer Vibes Sticker Pack (merch-title)
- Rhode Coffee & Pastry Sticker Pack (limited edition) (merch-title)
- Havenly FALL EDITION  stickers – Limited Edition (merch-title)
- Havenly Bubble Pink Charm – Mini Care Edition (with AXIS-Y Sample) (merch-title)
- Havenly Bubble Pink Charm – Keychain (merch-title)
- Havenly Lucky Charm – Mini Care Edition (with AXIS-Y Sample) (merch-title)
- Havenly Lucky Charm Keychain – Pink Edition (merch-title)
- The Havenly Girls Club Tote Bag (limited edition) (merch-title)
- Revolution Jelly Bronzer Stick (ingestible-supplement)
- Lip Case IPhone 15 Pro Max (merch-title)
- Medicube AGE-R Booster Pro Black + Free Collagen Jelly (Limited Edition Bundle) (ingestible-supplement)
- Medicube AGE-R Booster Pro Pink + Free Collagen Jelly Cream (Limited Edition Bundle) (ingestible-supplement)
- Havenly minis bundle (merch-title)
- HAVENLY Sticker Summer Vibes edition (merch-title)
- Havenly Sticker Pack – Eid Edition (merch-title)
- HAVENLY E-Gift Card (merch-title)
- Havenly back to school stickers – Limited Edition (merch-title)
- sheglam Crystal Jelly Glaze Stick (ingestible-supplement)
- Medicube Salmon DNA PDRN pink collagen jelly gel mask (ingestible-supplement)
- medicube Collagen Jelly Cream (ingestible-supplement)
- Essence jelly GRIP undereye primer stick (ingestible-supplement)

## How to run

1. Supabase Dashboard → **Connect** → Session pooler → copy the URI (contains the DB password).
2. ```powershell
   $env:DATABASE_URL = "postgresql://…"; node scripts/seed-catalog.mjs
   ```
3. Re-running is safe: existing slugs (including the original hand-made 31 products with
   photos) are never modified; on the test database a second run changed nothing.

Verified end-to-end by `node scripts/test-seed-catalog.mjs` (embedded Postgres: schema + seed +
this catalog + idempotency; all checks pass).

## Known follow-ups

- `/shop` shows the newest 48 with no pagination — needs paging/infinite scroll now that the
  catalog is 3.5k products.
- Product photos: source official brand packshots (top sellers first) via the existing
  pipeline; owner uploads for the long tail.
- New top-level categories have no tile photo yet (Admin → Categories → upload).
- Search aliases are seeded with Arabic product-type words; brand-specific Arabic aliases can
  be added per brand in the admin.

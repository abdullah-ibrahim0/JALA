# JALA — asset-completion handoff (for Cursor / any coding agent)

This brief hands off the remaining **product-photo** and **brand-logo** work on the JALA
store. It explains the codebase, the exact asset pipeline, what's already done, what's
missing (down to per-brand counts), and the precise steps + file formats to finish. Read
sections 1–4 before writing any code.

---

## 0. The task in one line

Fill the remaining **2,980 product photos** and **11 brand logos** by sourcing each asset
from the **product's / brand's own official website**, running it through the existing
normalize scripts, and appending to the existing JSON manifests — then `npm run verify`
and commit. A machine-readable gap list is at `docs/asset-gaps.json`.

## 1. Project overview

- **Stack:** Next.js 16 (App Router, Turbopack, `src/proxy.ts` not middleware), React 19,
  TypeScript strict, Tailwind v4, shadcn (RTL-patched), next-intl v4 (Arabic default,
  `[locale]` routing), Supabase (Postgres + RLS + Storage), Zustand, Embla, GSAP,
  Phosphor icons. Bilingual **AR/EN with real RTL**.
- **Run:** `npm install`, then `npm run dev` (owner's dev server holds :3000; a production
  smoke test is `npm run build` then `npx next start -p 3001`).
- **Gate before every commit:** `npm run verify` = `typecheck` + `lint` + `lint:rtl`
  (a custom gate that bans physical direction classes — use `ps-*/pe-*/start/end`, never
  `pl-*/left`) + `vitest`. Two React-compiler warnings are pre-existing and OK; **zero
  errors** is the bar.
- **Deploy:** auto-deploys from `main` to Vercel (`jala-eta.vercel.app`).
- **Env:** `.env.local` holds `NEXT_PUBLIC_SUPABASE_URL`, the publishable key, and (for
  scripts) `DATABASE_URL` (Supabase → Connect → Session pooler). Never commit these.
- **Database is already seeded**: 3,509 products / 6,270 variants / 256 brands are live in
  the owner's Supabase. Catalog source of truth for slugs: `scripts/data/jala-catalog.json`.
  Prices are set to 50 EGP under the competitor per owner instruction. Do **not** re-seed.

## 2. How images resolve at runtime (read this before touching assets)

Two layers, checked in order by `src/features/catalog/api/images.ts`:

1. **Admin uploads** (DB `product_images.path` / `brands.logo_path`) — Supabase Storage.
2. **Shipped assets** — local files under `public/`, indexed by JSON manifests in
   `src/features/catalog/assets/`. **This is what you will add to.**

Product cards/pages call `shippedProductImages(slug)` and brand tiles call
`resolveBrandLogoUrl(slug, dbPath)` + `brandLogoPlate(slug, dbPath)`. A slug with **no**
manifest entry and no upload falls back to a branded placeholder (never a broken image), so
adding a manifest entry is all it takes to make a real asset appear.

### The three manifests + their pipelines

| Asset              | Files live in                               | Manifest                                            | Normalize script                                                          | Renditions                                       |
| ------------------ | ------------------------------------------- | --------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------ |
| Brand logos        | `public/brands/<slug>.{svg,webp}`           | `src/features/catalog/assets/brand-logos.json`      | `scripts/normalize-logos.mjs --in public/brands/_raw --out public/brands` | 400×200 transparent WebP, or SVG copied verbatim |
| Product photos     | `public/products/<slug>/1.webp`             | `src/features/catalog/assets/product-images.json`   | (sharp inline; see §5)                                                    | fit inside 1200×1200 WebP q82                    |
| Category/lifestyle | `public/lifestyle/cat-<slug>.webp` (+`-sq`) | `src/features/catalog/assets/lifestyle-images.json` | `scripts/prepare-lifestyle-images.mjs`                                    | 1200×1500 + 1000×1000                            |

Raw download dirs `public/brands/_raw/` and `public/lifestyle/_raw/` are **gitignored**
(staging only). The normalized outputs and the manifests are committed.

**Manifest entry formats** (append; never rewrite existing keys — the original hand-made
31 products and the 271 shipped logos are authoritative):

```jsonc
// brand-logos.json  — keyed by brand slug
"sheglam": { "path": "/brands/sheglam.svg", "sourceUrl": "...", "sourcePage": "...",
             "retrievedAt": "2026-09-02", "format": "svg", "status": "ok",
             "plate": "dark",   // ONLY if the logo art is white/near-white (see §6)
             "notes": "header wordmark" }
// use { "path": null, "status": "not_found", "notes": "..." } when no official source exists

// product-images.json — keyed by product slug, value is an ARRAY
"cosrx-...-essence": [ { "path": "/products/cosrx-...-essence/1.webp", "variantLabel": null,
                         "sourceUrl": "...", "sourcePage": "...", "retrievedAt": "2026-09-02",
                         "status": "ok", "notes": "official cosrx.com packshot; matched \"...\"" } ]
```

## 3. What's already done

- **Brand logos: 245 / 256** live (official sources, provenance recorded, white marks on
  dark plates). 11 remain (§6).
- **Product photos: 732** live (2026-09-02). ~2,771 remain (§5). Use
  `scripts/source-packshots.mjs --brand <slug> --domain <official-domain>` — it reads
  the brand's own Shopify feed, matches conservatively, normalizes and stages; then
  `scripts/merge-packshots.mjs`. Do NOT loosen the matching without re-reading the
  comments in that file: every rule in it exists because an earlier version shipped a
  wrong photo (a 10ml freebie for a full-size jar, one arbitrary shade for a
  multi-shade parent, two different eye creams treated as one).
  The brands left with the most missing bestsellers — La Roche-Posay, Benefit,
  Charlotte Tilbury, Maybelline, Sephora, Clarins — are all **non-Shopify**, so they
  need the Playwright + JSON-LD route in §5, not this script.
- **24 category tile photos** (licensed Pexels editorial) — complete.
- Storefront: filterable shop with Load-more, admin dashboard (full CRUD + offers +
  homepage + shipping + settings + consultations), bilingual, deployed.

## 4. The gaps — `docs/asset-gaps.json`

That file has `productsMissingPhotos` (2980), `byBrand` (sorted, with per-brand `missing`
and `best` = # of bestsellers missing), and `brandsMissingLogos` (11). Prioritize by
`best` first, then `missing`. Top opportunities that have **open official Shopify catalogs**
(easiest wins): `essence`, `medicube`, `e-l-f`, `skin1004`, `vt-cosmetics`, `some-by-mi`,
`farmstay`, `beauty-of-joseon`, `numbuzin`, `cosrx`, `anua`, `sheglam`, `rare-beauty`,
`huda-beauty`, `nyx-professional-makeup`, `fenty-beauty`, `kayali`, `sol-de-janeiro`.
Brands with **no** official online catalog → owner upload (§7): `soul-and-more`, `ibraq`,
`assaf`, `laverne`, `momento`, `others`, and most fragrance houses.

## 5. Finishing product photos (the method that works)

**Preferred path (owner-approved Havenly source → database):** run the import script
that writes directly to Supabase Storage + Postgres — no local manifest required:

```bash
# Add to .env.local (never commit):
#   SUPABASE_SERVICE_ROLE_KEY=...   (Dashboard → Settings → API)
#   DATABASE_URL=...                (Session pooler URI, same as seed-catalog.mjs)

npm run import:havenly:dry          # preview matches (needs DATABASE_URL)
npm run import:havenly              # all products + logos → Storage + DB
npm run import:havenly -- --limit 100 --products-only
node scripts/import-havenly-assets.mjs --match-stats   # feed stats only, no DB
```

The script (`scripts/import-havenly-assets.mjs`) pulls from the public Shopify feed at
havenlycosmetics.com (slug === handle, 3486/3486 match). Each packshot is normalized with
`normalizePackshotBuffer`, uploaded to the `product-images` bucket at
`products/<slug>/1.webp`, and a row is inserted into `product_images`. Brand logos (where
Havenly has a collection image) go to `brand-logos` and `brands.logo_path`.

Per brand, once (official-brand fallback when Havenly has no image):

1. Find the brand's **official** store domain. Test `https://<domain>/products.json?limit=250&page=N`
   — most K-beauty/DTC brands are Shopify and expose it. Cache the whole catalog once.
   For non-Shopify official sites (L'Oréal, La Roche-Posay, Maybelline, NYX, luxury
   fragrance), render the product page with **Playwright** (installed) using a realistic
   User-Agent + full client-hint headers (this defeats the Akamai/CF challenges), and read
   the packshot from **JSON-LD `Product.image`** → `og:image` → largest `<img>` srcset.
   Downloading via an in-page `fetch()` on a same-origin page beats CDN 403s.
2. **Match conservatively.** Normalize our `nameEn` and the official title (lowercase, strip
   brand name, size, SPF, shade, punctuation; fold UK/US spelling). Accept only on
   unambiguous token-set equality. **Fragrances must match concentration (EDP/EDT) AND
   gender** (read `/men/` vs `/women/` in the URL — this caught a wrong-bottle bug). When in
   doubt, skip: a wrong photo is worse than none.
3. Download to `public/products/<our-slug>/1.webp` after normalizing with sharp:
   `sharp(buf).resize(1200,1200,{fit:'inside'}).webp({quality:82})`. Verify width ≥ 500 and
   that it's a real image (reject HTML challenge pages). Do not alter the depiction.
4. Append the entry to `product-images.json` (format in §2). Keep a provenance note.

A reference implementation of the shipping step is `scripts/seed-catalog.mjs`'s sibling
scratch scripts; the simplest path is: stage normalized files in a temp dir + a small
manifest, then a merge script copies new-slug files into `public/products/<slug>/1.webp`
and appends to `product-images.json` (skip slugs already present). Batch it brand-by-brand;
run several Playwright workers in parallel but be polite (300–1500 ms between requests,
abandon a domain after ~3 hard blocks and note it).

## 6. Finishing brand logos (11 left)

Missing (from `brandsMissingLogos`): `chanel-paris`, `dsquared2`, `wishful`, `topface`,
`paul-vess`, `moms-bath-recipe`, `moev`, `duo`, `wadi-al-khaleej`, `secret-solution`, and
`others` (not a real brand — ignore). **Havenly collection images exist for
`chanel-paris`, `dsquared2`, `wishful`** — `npm run import:havenly -- --logos-only` uploads
them to `brand-logos` + `brands.logo_path`. The other seven have no Havenly collection
image → owner upload in Admin → Brands (§7).

Method for any new logo: download the official header wordmark (SVG preferred, else largest
clean PNG) to `public/brands/_raw/<slug>.<ext>`, run `node scripts/normalize-logos.mjs`,
then append to `brand-logos.json`. **Dark-plate rule:** if the logo art is white/near-white
(would vanish on the white tile), set `"plate": "dark"`. To detect this reliably, rasterize
with sharp and check the fraction of opaque pixels that are near-white (>0.8 near-white with

> 0.15 transparency ⇒ `plate:"dark"`). Never recolor/crop a logo (trademark integrity);
> extracting one inline `<svg>`/`<symbol>` verbatim (adding only a root `xmlns`/`viewBox`, and
> removing a **duplicate** `id` so it's valid XML) is fine.

## 7. Everything else still outstanding (owner tasks + polish)

- **Stock counts** are placeholders (20 per in-stock variant). Set real numbers in
  **Admin → Products → Bulk price & stock**.
- **Local-brand photos & the 11 missing logos**: upload via Admin (auto-compresses). Fastest
  path for brands with no official online catalog.
- **Hero video**: still the owner's `vid2` (a screen recording with a baked "give me 10 days"
  caption = an unprovable results claim). Replace via **Admin → Homepage → Hero video**, or
  use the licensed alternative recorded in `src/features/catalog/assets/hero-video.json`.
- **Category photo `for-her`** is a moody lace-veil editorial — swap in Admin → Categories if
  a softer look is wanted. `deodorants`/`oral-care` are the least glamorous categories.
- **Price sanity**: 29 variants hit the 50%-of-source price floor — listed in
  `docs/CATALOG-IMPORT.md`; review in the bulk editor.
- **`/shop`** pagination is Load-more (owner's choice) via the `browse_catalog` RPC
  (`supabase/browse.sql`, already applied). Filters live in the URL.
- **Reset the Supabase DB password** (it was shared in chat during seeding).
- Optional/known follow-ups: customer accounts, e2e tests, Lighthouse/a11y audit vs BRIEF §15.

## 8. Guardrails

- Never break the RTL gate (`ps/pe/start/end`, not `pl/pr/left/right`) or add raw strings in
  `src/app`/`src/features` JSX (next-intl only; `react/jsx-no-literals` is enforced).
- Append to manifests; don't overwrite existing keys.
- `npm run verify` must pass (0 errors) and `npm run build` must compile before you commit.
- Keep commits scoped; the working branch is `main` (push `git push origin HEAD:main`).

# JALA — UX/UI + data-integrity handoff (post-catalog-import)

After importing the full ~3,500-product catalog, several UX problems appeared that the
pre-import design never had to handle (too many categories/brands, admin nav at scale), plus
one data bug. This document is the complete, verified context for finishing them. Read
`CURSOR-BRIEF.md` first for the project/asset overview; this file covers the interface and
data work. Every file path below was checked against the current tree.

**Working agreement:** gate with `npm run verify` (0 errors; 2 pre-existing React-compiler
warnings are OK) and `npm run build` before each commit. RTL gate bans physical-direction
classes — use `ps/pe/ms/me/start/end`, never `pl/pr/left/right`. No raw strings in
`src/app`/`src/features` JSX (next-intl only; add keys to `messages/en.json` + `messages/ar.json`).
Push to `main`. Do bilingual AR/EN for every new string and test both locales (`/en`, `/ar`).

---

# STATUS — 2026-09-02

All ten items below were worked. The original context is kept intact underneath; this
block says where each one actually landed.

| #   | Item                           | State                                                                |
| --- | ------------------------------ | -------------------------------------------------------------------- |
| 1   | Brand mis-bucketing / DB drift | **Code done. Needs the owner to run one SQL file.**                  |
| 2   | Category IA                    | **Done** — 5 department tiles + header mega-menu                     |
| 3   | 256-brand UX                   | **Done** — A–Z directory, curated strip, scrollable facet            |
| 4   | Filters + scrollbar            | **Done**                                                             |
| 5   | Hero animation                 | **Done**                                                             |
| 6   | Arabic font                    | **Waiting on the owner** — three candidates to pick from             |
| 7   | Admin mobile nav               | **Done** — needs an admin login to confirm visually                  |
| 8   | Consultation prominence        | **Done**                                                             |
| 9   | Remaining assets               | **In progress** — 529 → 732 photos; the rest needs a Playwright pass |
| 10  | Earlier leftovers              | **Owner tasks**                                                      |

## What the owner has to do

1. **Run `supabase/reconcile-catalog.sql`** in Supabase → SQL Editor. Until then the
   live database still lists 8 products under the bucket brand and 18 descriptions
   still read "Others's body moisturizer…". The storefront already hides the label,
   so nothing is visibly broken, but the data is still wrong.
   Proven against a disposable Postgres by `node scripts/test-reconcile-sql.mjs`
   (11 checks, including "prices and stock untouched" and idempotency).
2. **Run `supabase/homepage-curation.sql`** — adds `categories.show_on_homepage`
   (the Admin → Categories toggle writes to it) and clears the demo seed's 9
   `brands.featured` flags so that flag means "the owner ticked it".
   Both files are safe to run twice.
3. **Pick an Arabic font** from the three candidates.
4. **Rotate the Supabase service-role key and DB password** — both were shared in
   chat during earlier sessions. Still outstanding.

## Notable corrections to this document

- **§1's symptom was already fixed.** A full scan of the live database found PIXI
  correctly on brand `pixi`, 0 brand mismatches beyond the 8 residual bucket rows,
  and exactly 1 category mismatch. A previous session's `fix-others-brands.mjs
--apply` had already re-synced. The real remaining problem was §1's _second_ half:
  10 genuinely un-branded rows still rendering "Others" to customers, and 18
  descriptions whose copy literally read "Others". Three of those had the wrong
  product-type template entirely (an eau de parfum described as a face mist).
- **§3's "brand facet already has a search box — good"** was not good enough. A
  capped list plus search hides every brand from anyone who doesn't already know the
  name. The facet now lists all 283 and pages in on scroll, with real logos.

## New tooling

| Script                           | What it does                                                        |
| -------------------------------- | ------------------------------------------------------------------- |
| `scripts/reconcile-catalog.mjs`  | DB↔catalog drift report · `--sql` migration · `--apply`             |
| `scripts/test-reconcile-sql.mjs` | Proves the migration on a disposable Postgres                       |
| `scripts/source-packshots.mjs`   | Official packshots from a brand's own Shopify feed · `--revalidate` |
| `scripts/merge-packshots.mjs`    | Folds staged runs into `product-images.json`                        |
| `scripts/asset-gaps.mjs`         | Regenerates `docs/asset-gaps.json`                                  |
| `scripts/screenshot.mjs`         | Now takes ad-hoc targets: `/en/shop@390x844m`, `@1440x900v+1600`    |

---

## 1. DATA BUG — brand mis-bucketing + DB drift (do this first; it's visible to customers)

**Symptom:** the live product page shows _"PIXI Clarity Tonic"_ under the brand **"OTHERS"**.

**Root cause (verified):** the database was seeded from an early `scripts/data/jala-catalog.json`
where products whose Havenly vendor was the generic house vendor, and whose brand wasn't in
the transform's known-brand list, were bucketed into a catch-all **`others`** brand. The
catalog file was later regenerated with better inference (the `others` bucket dropped from 79
products to 18) — **but the live Supabase DB was never re-synced**, so it still holds the old,
wrong `brand_id` assignments (PIXI, Eucerin, Embryolisse, SheaMoisture, etc. under `others`).

**Two problems to fix:**

1. **DB is stale vs the catalog.** The catalog is the source of truth (`scripts/data/jala-catalog.json`,
   3,486 products keyed by slug). Write a reconcile script (needs `DATABASE_URL`, session pooler):
   for each catalog product, ensure the DB `products.brand_id` matches the catalog `brandSlug`
   (create any missing brand rows first), and correct `category_id` the same way. Idempotent,
   slug-keyed, like `scripts/seed-catalog.mjs`. **Do not** re-insert products or touch prices/stock
   the owner may have edited — only fix `brand_id`/`category_id` where they disagree with the catalog.
2. **The 18 real `others` are genuinely un-branded** — multi-brand bundles ("K-BEAUTY GLOW MINIS
   bundle", "GLOW AND GRIP BUNDLE"), a makeup bag, and brands still absent from the list (Eucerin,
   Embryolisse, SheaMoisture, Manuka). Fix by: (a) adding those as real brands and re-inferring, and
   (b) for true bundles, either a proper **"Bundles & Sets"** brand or hide them. Never show "Others"
   as a brand name to customers — if a bucket must remain, label it neutrally and don't link it as a brand.

**Also:** the storefront still renders products with `brandSlug: "others"`. Once reconciled, confirm no
customer-facing "OTHERS" label remains (`ProductCard`/`product-detail` use `product.brand.nameEn`).

---

## 2. Category IA — far too many categories on the homepage & header

**Symptom:** the homepage "Shop by category" shows ~24 tiles (For Her, For Him, Face Makeup,
Eye Makeup, Hair Wash, …); the header top-nav lists every top-level category. It's overwhelming.

**Root cause (verified):** `CategoryTiles` in
`src/features/catalog/components/home-sections.tsx` renders **every** category with
`productCount > 0` (`const visible = categories.filter((c) => c.productCount > 0)`), and the
header maps all `categoryItems`. After the import there are 4 top-level + ~24 children.

**Fix direction:**

- Introduce a small curated set of **main categories** for the homepage (target 6, max 8):
  the 4 existing top-levels (Skincare, Makeup, Hair, Body) + Fragrance, and maybe Offers/Best
  sellers. Children (For Her/Him, Face/Eye/Lip Makeup, etc.) belong **inside** a category page
  or a header mega-menu, not on the homepage grid.
- Make it owner-controllable: add a boolean like `categories.show_on_homepage` (migration +
  admin toggle in `src/features/admin/catalog/components/category-manager.tsx`), or a curated
  ordered list in settings. `CategoryTiles` then renders only featured top-levels.
- Header: show the 4–5 top-levels; put children in a dropdown/mega-menu (the header already
  receives `categoryItems` in `src/shared/ui/storefront/header.tsx`). Keep RTL correct.
- The homepage section order/visibility is already admin-driven via `settings.homepage_sections`
  (Admin → Homepage) — reuse that; don't hardcode.

---

## 3. Too many brands — needs large-catalog UX

**Symptom:** 256 brands make the brands page, homepage brand strip, and filter list unwieldy.

**Fix direction:**

- **Homepage brand strip** (`BrandStrip` in `home-sections.tsx`): show only `featured` brands
  (the `brands.featured` flag exists and is admin-editable) + a "View all" → `/brands`. Cap ~12–15.
- **Brands page** (`src/app/[locale]/(store)/brands/…`): add an A–Z jump index and/or a search
  box; group alphabetically; lazy-load. Keep logos (now 245/256) tidy in a uniform grid.
- **Shop filter brand facet** (`FilterPanel` in `shop-browser.tsx`): already has a search box —
  good; consider showing "popular/featured brands first, then all", and a count.

---

## 4. Filters UI polish + ugly native scrollbar

**Symptom:** the shop filter sidebar shows a chunky gray OS scrollbar and the panel feels rough.

**Root cause (verified):** the sidebar and brand list use `overflow-y-auto` with the default
browser scrollbar (`src/features/catalog/components/shop-browser.tsx`: the `<aside>` sticky
container and the brand `<ul className="... max-h-60 overflow-y-auto">`).

**Fix direction:**

- Add a thin, themed scrollbar utility in `src/app/globals.css` (`scrollbar-width: thin;
scrollbar-color: var(--border) transparent;` + `::-webkit-scrollbar{width:6px}` +
  `::-webkit-scrollbar-thumb{background:var(--border);border-radius:9999px}`) and apply it to
  the filter containers (and reuse anywhere else that scrolls).
- General filter polish: tighten spacing, make the accordion headers lighter, ensure the active
  chips row and the mobile filter Sheet feel consistent with the pink/plum design system
  (use the `ui-ux-pro-max` skill for the visual pass). Keep it accessible (focus rings, aria).

---

## 5. Hero carousel — weak transition/swipe animation

**Symptom:** the slide transitions feel cheap/janky.

**Context (verified):** `src/features/catalog/components/hero-carousel.tsx` uses Embla with the
`embla-carousel-fade` plugin + `embla-carousel-autoplay`, `opts={{ loop:true, align:"start" }}`,
and a `motion-safe:duration-700` product-frame transform. The video slide + the promo slides
share one carousel.

**Fix direction:** refine the fade timing/easing so slides cross-dissolve smoothly; make the
autoplay interval calmer; ensure the first (video) slide → second slide transition isn't abrupt;
consider a subtle Ken-Burns/parallax on the media only (motion-safe, respects reduced-motion).
Don't add heavy libraries — Embla + CSS is enough. Verify on mobile and in RTL (`direction` is
already wired from locale).

## 6. Arabic font (still not liked)

Current: **Almarai** (`src/shared/ui/fonts.ts`, exposed as `--font-arabic`; the Latin face is
Plus Jakarta Sans). The owner has now rejected Alexandria and Almarai. This is subjective —
propose 2–3 options and let the owner pick from screenshots rather than guessing again. Strong
MENA-retail candidates via `next/font/google`: **IBM Plex Sans Arabic**, **Cairo**, **Tajawal**,
**Rubik** (has Arabic), **Noto Kufi Arabic** (more editorial). Change only `fonts.ts` + the
`--font-arabic` var in `globals.css`; screenshot `/ar` home + a product card + the hero headline
for each and get a decision. Keep the weight range the components use (300/400/700/800).

## 7. Admin mobile navigation is broken

**Symptom:** on a phone the admin only exposes the bottom bar; you can't reach all admin pages.

**Root cause (verified):** `src/features/admin/shell/components/admin-shell.tsx` renders the full
nav in a **desktop sidebar** and a **fixed bottom bar** that is `lg:hidden` and a fixed-height
`grid` (`className="fixed inset-x-0 bottom-0 ... grid h-16 ... lg:hidden"`). With ~9 enabled pages
(Dashboard, Orders, Products, Brands, Categories, Offers, Homepage, Shipping, Settings,
Consultations) the bottom grid can't fit them — items overflow/truncate and several pages are
unreachable on mobile.

**Fix direction:** add a proper mobile admin drawer — a hamburger in the admin top bar that opens
a `Sheet` (shadcn, already used) listing **all** enabled nav items with icons + labels. Keep the
bottom bar for the top ~4 destinations only, or replace it with the drawer entirely. Ensure the
active route is highlighted (`usePathname` is already imported) and it's RTL-correct.

## 8. Consultation — make it prominent & creative

**Symptom:** the free-consultation offer + the store phone/WhatsApp aren't visible or inviting
enough; the owner wants customers to notice it immediately in a creative way.

**Context:** there's a `ConsultationBand` homepage section, a `/consultation` page/form, and the
phone/WhatsApp live in `settings` (`whatsappNumber`, `consultationPhone`) surfaced in the footer.

**Fix direction:**

- Add a **floating WhatsApp/consultation button** (bottom corner, motion-safe, RTL-aware) present
  on all storefront pages, linking to `whatsappLink(settings.whatsappNumber)` — the helper exists
  in `src/shared/lib/phone.ts`. Don't cover the bottom nav on mobile.
- Make the homepage `ConsultationBand` more of a hero moment (editorial image + clear "Free skin
  consultation — chat with us" CTA showing the number/WhatsApp).
- On the PDP, the "Ask us — it's free" line is good; tie it to WhatsApp with the product name
  prefilled. Keep copy claim-free (BRIEF §9 — no medical claims).
- All new copy bilingual (namespace `consultation` already exists in messages).

## 9. Remaining assets (in progress; resumable)

- **Product photos:** ~2,980 still missing (`docs/asset-gaps.json`, sorted by brand, bestsellers
  first). Method + pipeline in `CURSOR-BRIEF.md` §2/§5. Two sourcing agents were mid-run when they
  hit the session rate limit (resets ~01:50 Africa/Cairo) — just resume. **Source from each
  brand's own official site** (Shopify `/products.json` for K-beauty/DTC; Playwright + JSON-LD for
  L'Oréal/LRP/NYX/luxury). A `scripts/import-havenly-assets.mjs` also exists in the repo that pulls
  from the competitor's feed; for a store being sold to a client, official-brand sources are the
  safer choice — owner's call.
- **Brand logos:** 245/256 live; 11 unreachable (`chanel-paris`, `dsquared2`, `wishful`, `topface`,
  `paul-vess`, `moms-bath-recipe`, `moev`, `duo`, `wadi-al-khaleej`, `secret-solution`, `others`).
  Quick owner uploads via Admin → Brands, or retry Chanel/Dsquared2 with Playwright.

## 10. Also outstanding (from earlier)

- Stock counts are placeholders (20/variant) — set real numbers in Admin → Products → Bulk.
- Hero video still the owner's clip with the baked "give me 10 days" caption — swap in Admin → Homepage.
- 29 price-floored variants to review (`docs/CATALOG-IMPORT.md`).
- **Rotate the Supabase service-role key and DB password** — both were shared in chat.
- Reconsider the `for-her` category photo (moody lace-veil) if a softer look is wanted.

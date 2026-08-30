# Decisions

One entry per real decision: what was chosen, the rejected alternatives, and why.

---

## D-001 — Framework: Next.js (App Router)

**Chosen:** Next.js 15, App Router, TypeScript strict, React Server Components where they fit.

**Rejected:**

- **Vite + React SPA** — client rendering can't set `<html lang dir>` before first paint without per-locale entry HTML or a prerender step, and SEO on ~500–2000 product pages would depend on bolted-on prerendering. Solving both well means rebuilding half of what Next.js ships.
- **Astro** — excellent for the catalog pages, but the cart/checkout/admin surfaces are deeply interactive; we'd run a React SPA inside islands anyway and lose the single-mental-model benefit.
- **Remix / React Router 7 framework mode** — viable, but no built-in image optimization pipeline and weaker ISR story for a large catalog; Next's `next/image` + ISR directly serves the LCP and SEO budgets in BRIEF §12.

**Why in one sentence:** server-rendered `dir`/`lang` before first paint, indexable per-locale product pages, and a built-in image pipeline are three brief requirements Next.js satisfies out of the box and the alternatives make us hand-build.

## D-002 — Skill install route: npm CLI (`uipro init`), not the plugin marketplace

**Chosen:** `ui-ux-pro-max-cli` v2.15.0 → `.claude/skills/ui-ux-pro-max`, committed to the repo.

**Rejected:** the marketplace route (`/plugin install …`) — it's an interactive Claude Code command the agent cannot execute; the brief sanctions the CLI fallback.

**Note:** v2.15.0 has no `references/quick-reference.md` / `references/pro-rules.md` as the brief describes. Their content now lives in `SKILL.md` (Quick Reference + Pre-Delivery Checklist sections) and `data/ux-guidelines.csv`. Read and adopted as the equivalent. On this Windows machine the runner is `python`, not `python3`.

## D-003 — Store identity

**Chosen:** **JALA / جالا** (owner-provided, 2026-08-28). Happy accident: it echoes Arabic جلاء ("clarity, polish") — the copy voice can lean on that. Name lives in `settings` (DB), design tokens, and i18n message files only — a rename is a settings edit, not a codebase sweep.

_(Superseded: an earlier mock "Nadara" was chosen before the owner supplied the real name; never shipped anywhere.)_

## D-004 — Supabase client key: new-format publishable key

**Chosen:** `sb_publishable_…` key as the browser client key, stored in `.env.local` (never committed). The legacy anon JWT the owner also supplied is recorded there as fallback but unused.

**Rejected:** legacy anon JWT as primary — Supabase is migrating away from JWT-shaped anon keys; the publishable key is revocable independently and is the documented forward path.

## D-005 — Items the owner deferred to me

- **Free-shipping threshold:** seeded at **LE 1,500** in `settings`; admin-editable, announcement bar reads it live. Rejected hardcoding (owner would need a deploy) and leaving null (announcement bar logic would need a special case for a value that will always exist).
- **Arabic copy:** written by me — MSA leaning Egyptian retail register, sentence case equivalents, no machine-translation dumps. Product names stay **English-only** per owner instruction (`name_ar` reserved for real Arabic names, per brief §13.10 — no transliterations).
- **Contact number:** `01012398333` (+20 10 1239 8333) for consultation phone, WhatsApp (`wa.me/201012398333`), and wallet numbers. InstaPay handle mocked as `jala@instapay` until the real one exists.

## D-006 — Brand list (owner-provided, 2026-08-28): K-beauty store

The owner's 29-name list is almost entirely Korean skincare. **Positioning is therefore K-beauty–first premium**, which feeds the design queries, category taxonomy, and copy voice. Names normalized from WhatsApp spellings to registered brand names:

| As given         | Seeded as        |
| ---------------- | ---------------- |
| Celimax          | celimax          |
| Cosrex           | COSRX            |
| Tirtir           | TIRTIR           |
| Arencia          | Arencia          |
| Anua             | Anua             |
| Beauty of jeason | Beauty of Joseon |
| Medicube         | medicube         |
| Haru haru        | Haruharu Wonder  |
| Isntree          | Isntree          |
| Some by mi       | SOME BY MI       |
| Axis -y          | AXIS-Y           |
| Farmstay         | FARMSTAY         |
| torriden         | Torriden         |
| Dr althea        | Dr. Althea       |
| Roundlab         | ROUND LAB        |
| Tocobo           | TOCOBO           |
| I'm from         | I'm from         |
| Pourito          | PURITO           |
| Mixsoon          | mixsoon          |
| Poula choice     | Paula's Choice   |
| Glow recipe      | Glow Recipe      |
| Numbuzin         | numbuzin         |
| Eqqual berry     | EQQUALBERRY      |
| Mary and may     | MARY&MAY         |

**Flagged for owner confirmation** (seeded as written, marked unverified in the DB row):

- "Centella" — probably SKIN1004 (Madagascar Centella line), possibly Centellian24. Seeded as SKIN1004 with `search_aliases: ['Centella']` pending confirmation.
- "Epii" — no confident match (Epimax? a Korean brand I can't identify?). Seeded as given.
- "Seoul 1988" — no confident match. Seeded as given.
- "Tresia" — no confident match (TREESIA?). Seeded as given.

Logos: downloaded locally from official sources per brief §8.5 during the storefront phase; wordmark fallback in the display face where no clean official asset exists.

## D-007 — Admin page overrides live under the admin slug

Brief §3.2 lists the `admin-orders` page override under the storefront project slug, but also mandates a separate admin design-system pass with its own slug. Generating `admin-orders` under the **admin** slug — retrieval reads the admin MASTER when building admin pages, so the override must live where retrieval looks. Deviation noted here per the brief's "say so" rule.

## D-008 — Design system: skill output reconciled against the brand photo

**Chosen:** owner-sampled palette (magenta `#C81169` CTA + blush `#F2ABCE`/`#FDF2F7`
atmosphere), Cormorant + Reem Kufi display, IBM Plex Sans + IBM Plex Sans Arabic body,
custom "Blush Editorial" style. Full rationale, contrast audit, and self-critique in
`docs/DESIGN-PLAN.md`; both `design-system/*/MASTER.md` files edited in place with a
changelog note (no `--force` — the persisted files were amended, not regenerated).

**Rejected:**

- Skill's dark+gold "E-commerce Luxury" palette — template answer, ignores the brand photo the owner explicitly designated as the color source.
- Skill's pink+lavender beauty palette — lavender accent drifts toward the banned purple-pink territory (it did validate our `#FDF2F7` surface tint independently).
- "Liquid Glass" style — skill's own metadata scopes it to Apple system chrome; blur costs frames on mid-range Android; §4.4 bans glass floats.
- Cormorant+Montserrat pairing — Montserrat has no Arabic sibling; Plex Sans/Plex Arabic are foundry siblings, which wins §4.2's optical-parity requirement.
- Admin dark IoT palette + Fira Code — owner runs a beauty business; admin shares the store palette on light surfaces. Density-8 spacing kept.
- Product-detail override's WebGL/Three.js recommendation — violates the §12 performance budget.

## D-009 — Hero reveal built in-house; Aceternity `Compare` rejected after review

**Chosen:** `SkinReveal` (src/features/catalog/components/skin-reveal.tsx): one illustrative photo rendered twice, top layer dulled via CSS filter and clipped to a draggable handle; pointer + touch + keyboard (real `role="slider"`), RTL-aware (before is always the START side), labeled "Illustrative", GSAP nudge skipped under reduced motion.

**Rejected:**

- **Aceternity UI `Compare`** — installed and read per BRIEF §4.5. It imports a `sparkles` particle component the registry did not ship (build break), adds a second animation library (`motion`) and a second icon family (`@tabler/icons-react`), hardcodes `alt="first image"`, has no keyboard path, and positions with physical `left:`/`clip-path inset` that breaks in RTL. Removed together with both dependencies.
- **Canvas frame sequence (BRIEF §9's suggestion)** — deferred, not rejected: it needs 16–24 rendered frames of a consented subject or clearly generated imagery; until that asset exists, the two-state reveal delivers the same interaction honestly with one licensed photo. Revisit when real frames are produced.

## D-010 — Brand logos and product photos ship locally, with provenance manifests

**Chosen:** official assets downloaded by `scripts/normalize-logos.mjs` / `scripts/normalize-product-images.mjs` into `public/brands` and `public/products`, normalized (transparent 400×200 logo canvas; 4:5 white packshot canvas), with source URL + retrieval date recorded in `src/features/catalog/assets/*.json`. Resolution order in `features/catalog/api/images.ts`: admin upload in Storage → shipped local asset → wordmark/letter fallback. Seeded placeholder image rows are ignored once a shipped image exists for that product.

**Rejected:**

- Uploading to Supabase Storage from the build machine — storage writes require a staff session or the service-role key, which never leaves the server; the admin's upload flow remains the way images reach Storage.
- Waiting for the admin UI before showing any imagery — the owner asked for local assets explicitly, and a store without product photos reads as broken.

## D-011 — Home brand strip is an auto-scrolling logo strip with a pause control (revised)

**Chosen (revised 2026-08-29):** Embla `auto-scroll` plugin on the shadcn carousel — direction-aware, draggable, pauses on hover/focus and via an explicit pause/play button, frozen under prefers-reduced-motion; the full grid lives at /brands.

**Superseded:** Magic UI `Marquee` (CSS keyframes) — its physical `translateX` animation rendered an empty strip in RTL even with `animation-direction: reverse`; removed together with its keyframes.

**Rejected:** a plain scroll strip on the home page (owner feedback: too static for the brand's premium positioning); an auto-rotating offers carousel (BRIEF §8.2 bans it — offers stay a snap rail).

## D-012 — Owner-directed redesign: image-led, color-blocked, modern sans (2026-08-29)

The owner reviewed the first visual slice against Source Beauty and Faces (Egyptian beauty
retailers) and rejected the serif-editorial direction as "old, basic, too white" and the
skin-reveal hero as "unrealistic". The owner also never said the store is Korean — the
K-beauty positioning I inferred from the brand list (D-006) was my assumption; all
customer-facing copy now says "skincare & beauty".

**Chosen:**

- **Type:** Plus Jakarta Sans (Latin) + Alexandria (Arabic) — both variable, both verified in
  the skill's font catalog; one family per script, weight carries hierarchy. Replaces
  Cormorant / Reem Kufi / IBM Plex.
- **Style:** the skill's _Soft UI Evolution_ (improved-contrast pastels, soft layered
  shadows, 12–16px radii) as the base; pill buttons ≥44px; blush page ground instead of
  white with white cards; plum footer/contrast blocks; magenta/plum/blush banner blocks.
- **Hero:** banner carousel (Embla via shadcn `carousel`) composed from real promotions,
  packshots, and licensed lifestyle photography — arrows, dots, pause control, stops under
  reduced motion and while focused (skill's Carousel rule). The brief's §9 skin-reveal
  concept is retired at the owner's request; the honesty constraints still apply to any
  future before/after imagery.
- **Registry components:** Magic UI `ShimmerButton` (read: pure CSS/React, no deps —
  adopted for the hero CTA); Magic UI `Marquee` (already adopted).

**Rejected:**

- 21st.dev `product-card-1` — no registry endpoint (showcase page only), depends on
  framer-motion; features (badges, swatches, wishlist, quick add) are re-implemented in our
  own card with i18n/RTL.
- Magic UI `InteractiveHoverButton` — physical translate-x animations (wrong direction in
  RTL) and a lucide arrow; one signature button effect is enough (BRIEF §4.3 restraint).
- The skill's `vibrant-and-block-based` style — its neon palette is the banned
  purple-pink/acid territory; `flat-design` — too corporate for beauty retail.

**Addendum (same day):** stock lifestyle photography (Pexels/Unsplash models) was sourced for
category tiles and hero backdrops, reviewed by the owner, and rejected ("the models are
ugly"). Removed entirely; category tiles are now composed from the store's own product
packshots on brand gradients, and the hero opens with the owner's brand video (a
higher-quality licensed clip is being sourced to replace the TikTok screen recording,
whose UI chrome and caption are baked into the pixels).


## D-013 — Palette v4: white page, dress-pink blocks, plum buttons, magenta accents (2026-08-29)

The owner judged v3 (pink page ground + pink hero + pink tiles) "a weird mix". Reading the
references again (Source Beauty: white page, one saturated hero block, dark pill buttons;
Faces: white page, single accent), the fix is hierarchy, not less pink:

- **Page:** white; quiet `#FDF2F7` bands only where a section needs separation.
- **Dress pink `#F2ABCE`:** the brand color, spent in big blocks — hero, announcement bar,
  consultation band, category-tile fallback — always with ink text (9.4:1).
- **Plum `#2A1520`:** primary buttons and the footer (white text 17:1) — the premium anchor.
- **Magenta `#C81169`:** accents only — sale badges, links, wordmark, focus ring.

**Also decided:** hero slides crossfade (Embla `fade` plugin) instead of sliding — the owner
read the slide seam as a "gap between cards"; category tiles return to editorial
photography (owner preferred photos over the product-collage experiment), with one
cohesive treatment (plum gradient + faint pink multiply) so different shoots read as one
campaign; the hero video is the owner's own clip, re-encoded at native height.

**Rejected:** dark/black buttons (the skill's "vibrant/block" direction) — plum keeps the warm
brand family; pink buttons (v3) — read as decorative rather than actionable.

## D-014 — Fast checkout, quieter cards, animated wordmark, warmer ground (2026-08-30)

Owner feedback on the v4 pass, and what changed:
- **"No fast checkout":** a cart drawer (end-edge sheet) now opens after every add with a
  one-tap **Checkout**; the product page gained **Buy now** (add + go straight to the
  one-page checkout). Adding still never navigates (BRIEF §7.1) — Buy now is the explicit
  fast path. The toast is gone; the drawer is the confirmation.
- **Card "still shitty":** card v3 — white packshot, ONE badge (sold out > discount > new),
  brand / name / bold price, wishlist heart, round plum add button on the image. The
  "Best seller" pill and full-width button were noise. Packshot backdrops are normalized to
  white by `scripts/whiten-packshots.mjs` (11 of 31 had grey/beige boxes); files locked by
  a running server are written as `<n>w.webp` siblings and the manifest re-pointed.
- **Delivery estimate on the PDP:** removed at the owner's request (the fee still shows the
  moment a governorate is chosen at checkout, which is where it matters).
- **Hero "video is taller, then empty":** every slide's media frame shares one fixed height
  per breakpoint; the video uses object-cover in that frame.
- **Logo:** `Wordmark` — heavy geometric letters in magenta with a dress-pink petal dotting
  the last A; letters rise in and the petal blooms once per session (sessionStorage), never
  under reduced motion; used in header, nav sheet, footer (light tone).
- **"Too many plain whites":** page ground tinted pink (#FCEDF4), bands a step deeper,
  brand strip on the dress pink; cards stay white so they pop. The v3 "weird mix" came from
  pink hero + pink ground + pink tiles at the same intensity; v4.1 keeps one intensity per
  layer (tint → band → block).

**Rejected:** a sticky bottom "add to cart" bar on mobile (it would fight the bottom nav —
BRIEF §10 forbids covering add-to-cart); a `Best seller` badge everywhere (the seed marks a
third of the catalog, so it carried no information).

## D-015 — Admin catalog & site control (2026-08-30)

- Products/brands/categories/offers/homepage/shipping/settings/consultations are all editable at `/admin/*`; every write goes through a server action that re-checks the staff session, validates with zod and calls `revalidatePath("/[locale]", "layout")` so the storefront reflects the change on the next request.
- Uploads go browser → public bucket with the staff session (storage RLS), compressed to WebP client-side (`browser-image-compression`); videos raw, capped at 40 MB. Paths, not URLs, are stored.
- Product images are replaced as a set on save (small lists; array order = `sort_order`); variants are diffed (update/insert/delete) so `order_items.variant_id` history survives.
- Offers preview runs the draft through `shared/lib/pricing.computeEffectivePrice` — the same function the storefront uses — via a client-safe wrapper (`features/admin/site/pricing-preview.ts`) because `api/site-admin.ts` pulls in `next/headers`.
- Hero video is owner-controlled through `settings.hero_media` (`{mode: default|custom|none, videoPath, posterPath}`); `Hero` falls back to the shipped clip when unset or malformed.

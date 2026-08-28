# BUILD BRIEF — Egyptian Cosmetics & Skincare Store + Admin Dashboard

You are the lead engineer and design lead on this build. Read this entire document
before writing a single line of code.

This brief tells you **what** to build and **which constraints are non-negotiable**.
It deliberately does **not** tell you how to architect everything. Where a decision is
left open, you research it, decide, and write down why. Do not ask permission for
decisions this brief hands to you — make them and document them.

---

## 0. RULES OF ENGAGEMENT

### 0.1 Hard gate: the design skill runs before any UI exists

The repo `nextlevelbuilder/ui-ux-pro-max-skill` is a design-intelligence skill with a
searchable local database (79 UI styles, 192 product palettes and reasoning profiles,
74 font pairings, 119 UX guidelines, 105 icons, 17 GSAP presets, 25 chart types,
22 stacks). **Install it and run it before you design anything.**

You may not write a component, a Tailwind config, a CSS variable, or a page until
`design-system/<slug>/MASTER.md` exists on disk and you have read it. If you catch
yourself writing `className=` before that file exists, stop and go back to Phase 1.

Section 3 is the exact procedure. Follow it literally — the skill has a documented
query contract and a persistence gotcha, and skipping either wastes the whole point of
using it.

### 0.2 What you decide vs. what you ask

**Ask me once, at the very start, in a single batched message — then proceed:**

| Blank | Why I need to give it to you |
|---|---|
| Store name (EN + AR) | Everything is named after it |
| Consultation phone / WhatsApp number | Sticky CTA + order follow-up |
| InstaPay handle + wallet number(s) | Checkout instructions |
| Supabase project URL + anon key | I create the project, you get the env |
| Brand list (~10–40 names) | Drives the logo pipeline |
| Free-shipping threshold (EGP) | Announcement bar + cart nudge |
| Who writes the Arabic copy | The site is fully bilingual (§13). If nobody is assigned, say so now — machine-translated beauty copy reads badly and undercuts the premium positioning |

**You decide, document, and do not ask about:**
framework and router, state management, form library, image pipeline, folder structure,
component library choice, animation library, testing approach, exact schema column types,
index strategy, deployment target, and every visual decision inside the constraints in §4.

### 0.3 Write down your decisions

Keep `docs/DECISIONS.md`. One entry per real decision: what you chose, the two or three
alternatives you rejected, and the reason in one sentence. If you can't name a rejected
alternative, you didn't make a decision — you took a default. Go back and actually choose.

### 0.4 Research is expected

You have web access. Use it. When you don't know the current API of something, look it
up rather than writing from memory — Supabase, the shadcn CLI, GSAP, and image formats
all move. Verify before you build on it.

### 0.5 Don't fake things

- If a skill search returns zero results, retry once narrower, then say out loud that
  you're falling back to built-in defaults. Never present an empty search as data.
- No placeholder products with lorem ipsum shipped as "done." Seed with 20–30 realistic
  rows using real brand and product names, real EGP prices, real variant labels.
- No stub functions that return `true`. If it isn't built, it isn't in the UI.
- If something in this brief turns out to be a bad idea once you're in the code, say so
  and argue your case. Don't silently build the wrong thing because I asked for it.

---

## 1. WHAT THIS IS

A direct-to-consumer online store for cosmetics and skincare in Egypt, selling
international brands (CeraVe, La Roche-Posay, The Ordinary, Cosrx, Beauty of Joseon,
e.l.f., Medicube…) alongside Egyptian brands. Prices in EGP. Customers are
overwhelmingly on mobile, on Egyptian mobile data, often on mid-range Android and
older iPhones.

**The single job of the storefront:** a woman who saw a product on Instagram lands on
her phone, finds it or something like it, and completes an order in under a minute
without creating an account.

**The single job of the admin dashboard:** the owner sits down with a phone in one hand,
verifies payment screenshots, and moves orders to shipped without thinking about it.

Everything else is secondary to those two sentences. When a design or engineering
decision is close, pick the side that serves them.

### 1.1 Reference points

| Reference | What to take from it | What NOT to take |
|---|---|---|
| `havenlycosmetics.com` (Egyptian, Shopify) | Section taxonomy, EGP formatting (`LE 1,250`), variant chips, strikethrough sale pricing, "From LE 65" ranges, category tiles with product counts, brand-per-card labels | Its visual design. It's a stock Shopify theme. We are not cloning it. |
| Shein | Speed of the browse→cart→order path, thumb-reachable controls, zero-friction guest checkout, aggressive but legible discount badges | Its density, its clutter, its dark patterns, its aesthetic |
| `21st.dev` | Real, usable. shadcn-format registry, components land in your repo as source you own. Use it for the parts that need to be exceptional. See §4.5 | Don't import 30 components from 8 different authors — the spacing and focus treatment won't match |
| `motionsites.ai` | Browse it yourself for motion inspiration — **but note: it's a paid prompt library, not a component source.** You cannot fetch prompts from it. Treat it as a mood board I'll describe to you, nothing more | Don't try to scrape it or pretend you used it |

Free alternatives for animated components worth checking before you hand-roll:
Magic UI, Aceternity UI, and the animated registries indexed on `21st.dev/community`.

---

## 2. PHASE 0 — SETUP

```bash
python3 --version          # skill's search script needs Python 3.x. If missing, tell me — do not install it yourself.
node --version             # need a current LTS
```

Install the design skill. **Marketplace route (preferred):**

```
/plugin marketplace add nextlevelbuilder/ui-ux-pro-max-skill
/plugin install ui-ux-pro-max@ui-ux-pro-max-skill
```

**If that fails with a symlink error** (known issue in versions before v2.5.1), use the CLI:

```bash
npm install -g ui-ux-pro-max-cli
cd <project-root>
uipro init --ai claude              # installs to .claude/skills/ui-ux-pro-max
```

The two install routes put the script in different places. Confirm which one you have
before running anything:

- plugin install → `python "${CLAUDE_PLUGIN_ROOT}/.claude/skills/ui-ux-pro-max/scripts/search.py"`
- CLI install → `python3 .claude/skills/ui-ux-pro-max/scripts/search.py`

Commit `.claude/skills/` to the repo if you used the CLI route, so the design system is
reproducible for anyone else who opens this project.

Before you go further, read `references/quick-reference.md` (all 119 UX guidelines) and
`references/pro-rules.md` (pre-delivery checklist) from inside the skill directory. You
will be held to both.

---

## 3. PHASE 1 — DESIGN SYSTEM (do this before any UI)

The skill has a **query contract**: one dominant intent, 2–5 meaningful terms, one
constraint. Long kitchen-sink queries return garbage. Respect it.

### 3.1 Detect the stack first

The skill's own instructions say **never assume a stack** — a hardcoded default
silently misroutes every recommendation. So make the §5 stack decision *before* the
stack-specific searches, and pass it explicitly.

### 3.2 Generate the design system

```bash
python3 .claude/skills/ui-ux-pro-max/scripts/search.py \
  "ecommerce cosmetics skincare premium" \
  --design-system \
  -p "<STORE_NAME>" \
  --variance 4 --motion 4 --density 5 \
  --persist --output-dir "<absolute-project-root>"
```

Notes that matter, from the skill's own docs:

- **`--output-dir` is not optional in practice.** Without it, files land relative to
  whatever directory the script happened to run from, and you'll lose them.
- Output goes to `design-system/<project-slug>/MASTER.md` plus a `pages/` folder.
- If `MASTER.md` already exists, `--persist` **silently skips** and leaves it alone.
  Check first, read it, and never pass `--force` — that's mine to authorize, not yours.
- Dial rationale: `--variance 4` because premium retail wants confident, not brutalist.
  `--motion 4` because this is a commerce site on Egyptian mobile data, not a showreel.
  `--density 5` for the storefront. Re-run with `--density 8` for the admin dashboard —
  dashboards want the tight 8–32px spacing scale, storefronts don't.
- Run a second `--design-system` pass for the admin with its own project slug. The
  storefront and the dashboard are two different products that share a palette.

Generate page overrides for the pages that genuinely deviate:

```bash
... --design-system --persist --output-dir "<root>" -p "<STORE_NAME>" --page "product-detail"
... --design-system --persist --output-dir "<root>" -p "<STORE_NAME>" --page "checkout"
... --design-system --persist --output-dir "<root>" -p "<STORE_NAME>" --page "admin-orders"
```

Retrieval rule for every page you build afterward: read `MASTER.md`, then check for
`pages/<page>.md`. If the page file exists its rules win. If not, Master is the only
source. Do this at the top of every page you build — not once at the start.

### 3.3 Supplement with targeted domain searches

Run these. They are chosen for this product, not generic:

```bash
S=".claude/skills/ui-ux-pro-max/scripts/search.py"

python3 $S "ecommerce product grid" --domain landing
python3 $S "product card variant swatch" --domain ux
python3 $S "checkout form minimal fields" --domain ux
python3 $S "inline validation error near field" --domain ux
python3 $S "mobile bottom navigation" --domain ux
python3 $S "search autocomplete suggestions" --domain ux
python3 $S "image lazy loading CLS reserve space" --domain ux
python3 $S "focus not obscured" --domain ux
python3 $S "icon button accessible label" --domain icons
python3 $S "decorative icon aria hidden" --domain icons
python3 $S "badge chip label wraps" --domain ux
python3 $S "elegant serif premium retail" --domain typography
python3 $S "sans serif variable arabic" --domain google-fonts
python3 $S "scroll reveal stagger" --domain gsap
python3 $S "beauty cosmetics feminine premium" --domain color
```

Then the stack pass, using the stack you actually chose:

```bash
python3 $S "form validation" --stack <your-stack>
python3 $S "image optimization responsive srcset" --stack <your-stack>
python3 $S "chip badge overflow nowrap" --stack html-tailwind
```

For the admin dashboard: `--domain chart` for the small analytics panel, and note the
skill's own rule — never rely on color alone to convey meaning in a chart.

### 3.4 Then plan, critique, and only then build

Before writing code, write a short design plan: palette as 4–6 named hex values, two or
three typefaces with their roles, a layout concept, and **one signature element** the
site will be remembered by.

Then review that plan against §4.4. If any part of it reads like the generic answer you'd
produce for any cosmetics site rather than a choice made for *this* brief, revise it and
say what you changed and why.

---

## 4. DESIGN CONSTRAINTS

### 4.1 The palette seed

The brand pink comes from a reference photo I gave you. I sampled the actual pixels:

| Role | Hex | HSL | Notes |
|---|---|---|---|
| Brand primary | `#C81169` | `hsl(331 84% 43%)` | The badge magenta. 5.6:1 on white — white text on it passes AA. This is your CTA color. |
| Brand pressed/hover | `#A50E56` | `hsl(331 84% 35%)` | Derived. Verify contrast yourself. |
| Blush accent | `#F2ABCE` | `hsl(330 73% 81%)` | The umbrella canopy. Surfaces and accents only — **never** text or a CTA. Fails contrast badly. |
| Blush surface tint | `#FDF2F7` | — | Section backgrounds, card fills |
| Ink (text) | `#2A1520` | — | Warm near-black plum, not `#000`. Premium reads warm. |
| Ink secondary | `#6B5460` | — | Must clear 4.5:1 on every surface you use it on — check, don't assume |

**The neon green `#68FF34` in that photo is a marketing arrow drawn on top of the
image. It is not a brand color. Do not put it in the palette.** If you need a
success/in-stock green, pick a muted one that harmonizes with the magenta and verify it.

These are **seeds, not gospel.** Run `--domain color`, reconcile against what the skill
returns, and if it argues for a shift, take the better palette and tell me why. Every
final pair gets contrast-checked — no exceptions, no "looks fine."

### 4.2 Typography

Left to you, with hard constraints:

- Two or three faces with distinct roles — a characterful display face used with
  restraint, a workhorse body face, and optionally a utility face for prices and data.
- Not Inter-plus-a-geometric-sans. That pairing is the default everyone reaches for.
- Body text base 16px minimum. Line-height 1.5. Nothing under 12px, ever.

**Arabic is a first-class type decision, not a fallback.** The site is fully bilingual
(§13), so the Arabic face gets chosen with the same care as the Latin one:

- Candidates worth searching: IBM Plex Sans Arabic, Almarai, Cairo, Rubik, Tajawal,
  Alexandria, Noto Sans Arabic. Prefer variable fonts.
- Latin and Arabic must share optical weight and apparent size. Mismatched, one language
  looks like the site is broken. Arabic usually needs a slightly larger optical size to
  sit level with a Latin face at the same nominal px.
- **`letter-spacing` destroys Arabic** — it disconnects the joined letterforms. Any
  tracking in the type scale must be zeroed for Arabic. This is a real bug, not a
  refinement.
- **Arabic has no uppercase.** `text-transform: uppercase` does nothing. If the design
  uses all-caps eyebrow labels or buttons, Arabic needs a different device for the same
  hierarchy — weight, size, or color. Solve it in the design plan, not at the end.
- Arabic needs more leading than Latin: roughly 1.7–1.8 where Latin sits at 1.5, because
  of diacritics and descenders.
- Split font loading with `unicode-range` so English visitors don't download Arabic
  glyphs and vice versa. Arabic webfonts are heavy; subset them.
- **Prices always render in Latin numerals**, even in Arabic UI. `LE 1,250`, not `١٢٥٠`.
  See §13.8 — the `Intl` default will get this wrong if you let it.

### 4.3 Motion

Restraint is the whole game here. Scattered effects are the loudest AI tell there is.

- One orchestrated moment (the hero, §9) plus quiet, purposeful micro-interactions.
- Not one duration for every transition. Exits faster than entrances.
- Never animate `width`/`height`. Transform and opacity only.
- `prefers-reduced-motion` respected everywhere, including the hero.
- Any scroll-triggered animation must not shift layout. CLS budget is hard (§12).

### 4.4 The "doesn't look AI-generated" spec

This is the requirement I care most about, so here it is concretely. Current AI design
clusters hard around a few looks. Avoid all of them:

**Banned outright:**
- Warm cream background near `#F4F1EA` + high-contrast serif display + terracotta accent
  near `#D97757`. This is the single most recognizable AI tell in existence.
- Near-black page with one acid-green or vermilion accent.
- Broadsheet layout: hairline rules, zero border-radius, dense newspaper columns.
- **Purple-to-pink gradient mush.** Note carefully: this is not the same as our solid
  brand magenta. A confident flat `#C81169` button is good. A lavender-to-hot-pink
  gradient hero is the thing every AI generates and it will kill the premium feel.
- Emoji as icons. Use a real SVG set (Lucide, Phosphor, Heroicons) — the skill has
  105 curated icon rows, search it.
- `01 / 02 / 03` numbered markers unless the content is genuinely a sequence.
- Floating glassmorphic cards over blurred color blobs.
- A generic stock photo of a smiling woman in a towel as the hero.
- Identical `300ms ease-in-out` on every single transition.

**Required instead:**
- Structural devices must encode something true. A divider divides two real things. An
  eyebrow label labels a real category. If a device is decoration, cut it.
- Spend your boldness in exactly one place — the signature element. Keep everything
  around it disciplined and quiet.
- Real copy, not filler. Copy makes a design feel as templated as the design does.
  Active voice, sentence case, plain verbs. A button says what happens: "Place order,"
  not "Submit." The action keeps its name through the whole flow — the button that says
  "Place order" produces a toast that says "Order placed."
- Empty states are invitations to act, not shrugs. Errors say what happened and how to
  fix it, and they don't apologize.
- Take one real aesthetic risk you can defend. Not taking a risk is itself a risk.

### 4.5 Component sourcing

Layered approach, in this order:

1. shadcn/ui primitives for the boring, correct foundations (dialog, sheet, select,
   toast) — accessibility and focus management for free.
2. One general registry for product surfaces, so forms, tables, and dialogs share
   spacing and focus treatment. Assembling from four sources shows on the first page.
3. Individual components from `21st.dev` or elsewhere **only** for the two or three
   pieces meant to stand out.

Every registry component that lands in the repo gets read before it ships. Community
registries are third-party code and some of it is careless.

---

## 5. PHASE 2 — TECH STACK (your call, argue it)

I said "Vite or anything." I mean it — pick what's right, not what I guessed.

Decide between:

**Vite + React + TS + React Router.** Simpler, faster HMR, trivially deployable, and a
pure SPA is fine if you handle meta tags. Cost: client-side rendering hurts SEO on
product and brand pages, and for a retail catalog organic search is real revenue.

**Next.js App Router.** Server rendering and ISR for product/brand/category pages,
built-in image optimization, better Core Web Vitals out of the box. Cost: more moving
parts, more ways to accidentally leak a server secret to the client.

Weigh it against: SEO on ~500–2000 product pages, LCP on Egyptian mobile data,
how fast the admin dashboard can be built, and how easy it is to keep the Supabase
service-role key out of the browser bundle.

There is now a third factor that matters more than either: **the site is fully bilingual
with RTL (§13), and `<html dir>` has to be correct before first paint.** A client-side
direction flip is a visible full-page jump on every load. Server rendering solves this for
free; a Vite SPA needs per-locale entry HTML or prerendering to solve it at all. Weigh
that alongside SEO — it's the same argument twice.

**My lean is Next.js**, for the SEO, the image pipeline, and correct `lang`/`dir` from the
server. But if you can make a Vite SPA hit the §12 budget *and* get direction right before
paint, ship that and defend it in `docs/DECISIONS.md`. Either way: **TypeScript, strict
mode, no `any`.**

Backend is Supabase — I'll create the project and give you the URL and anon key.
Tailwind for styling with design tokens as CSS variables. Raw hex values in components
are a defect, not a style choice.

---

## 6. PHASE 3 — DATA MODEL

Deliver **one idempotent SQL file** at `supabase/schema.sql` that I paste into the
Supabase SQL editor in a single shot. It must include tables, constraints, indexes,
RLS policies, helper functions, storage buckets and their policies, triggers, and a
separate `supabase/seed.sql`. If I have to run four files in the right order, you've
failed the deliverable.

### 6.1 Tables

**Every user-facing text field is bilingual (§13).** Pick the pattern and justify it:
paired columns (`name_en` / `name_ar`), a `jsonb` translations column, or a separate
translations table. My lean is paired columns for a fixed two-locale product — simplest,
directly indexable, and it keeps the full-text search columns straightforward, which a
`jsonb` approach makes awkward. Whatever you pick, apply it consistently and note the
FTS implication.

Bilingual fields cover: brand names, category names, product name / short description /
long description / how-to-use / ingredients, concern labels, promotion badge labels,
governorate names (all 27, in Arabic too), and every string in `settings` that reaches a
customer. Arabic falls back to English when empty, never to blank.

Design the columns yourself. These are the entities and the non-obvious requirements:

- **`brands`** — slug, name (+ Arabic), logo path, country, featured flag, sort order.
- **`categories`** — self-referencing parent for subcategories, image, sort order.
- **`products`** — brand FK, category FK, name (+ AR), short and long description,
  how-to-use, ingredients, and **`skin_concerns text[]`** (acne, pigmentation, dryness,
  aging, sensitivity, oiliness) — this powers §8.3 and the consultation funnel.
- **`product_variants`** — the real sellable unit. Shade name *or* size (`50 ml`,
  `Rose Souffle`), optional `shade_hex` for swatch rendering, price, `compare_at_price`
  for strikethrough, stock qty, default flag. Every product has ≥1 variant even if it
  has no options — do not special-case single-variant products, it always ends badly.
- **`product_images`** — optionally variant-scoped so picking a shade swaps the image.
- **`promotions`** — type (percent / fixed / bundle / buy-X-get-Y), value, window,
  scope (product / brand / category / all) + target, badge label. The admin builds
  offers here; the storefront reads computed effective prices.
- **`orders`** — see §7 for the exact field list. Plus: human-readable `order_number`,
  a `access_token uuid` so guests can view their own order without an account,
  `payment_status` (`unpaid` → `proof_submitted` → `verified` | `rejected`),
  `fulfillment_status` (`new` → `confirmed` → `packed` → `shipped` → `delivered`,
  plus `cancelled` / `returned`), nullable `user_id`.
- **`order_items`** — **snapshot** product name, variant label, and unit price at
  purchase time. Never join to live prices for historical orders.
- **`payment_proofs`** — order FK, storage path, sender reference, reviewer, review
  timestamp, review note.
- **`profiles`** — mirrors `auth.users`, holds `role` (`customer` / `staff` / `admin`)
  and a default address.
- **`shipping_zones`** — one row per Egyptian governorate (there are 27), fee, ETA days.
  Seed all 27.
- **`settings`** — single-row or key-value: free-shipping threshold, WhatsApp number,
  InstaPay handle, wallet numbers, consultation phone, announcement bar text, hero media.
  The owner edits these in the admin, never in code.
- **`consultation_requests`** — name, phone, concern, status.
- **`saved_items`** and **`carts`** — for logged-in sync only (see §7.1).

### 6.2 Search

Full-text search over product name, brand name, category, and shade names, as a
generated `tsvector` column with a GIN index. Add `pg_trgm` and a trigram index for
typo tolerance on brand names — Egyptian shoppers type "cerave", "cera ve", "سيرافي",
and "ceravee" and all four must find CeraVe. Expose it as an RPC.

**Search has to work in both scripts, and this is the part people get wrong.**

- Index both locales. A query in either language searches both — someone typing Arabic
  must still find products whose names are only stored in English.
- **Arabic normalization is mandatory** or search fails constantly. Before indexing and
  before querying, normalize: `أ إ آ ٱ → ا`, `ى → ي`, `ة → ه`, `ؤ → و`, `ئ → ي`, strip
  tashkeel (diacritics) and tatweel (`ـ`). Without this, "مرطب" won't match "مُرَطِّب".
  Do it in one shared SQL function used by both the generated column and the RPC, so they
  can never drift apart.
- Verify whether your Postgres version ships an `arabic` text-search configuration before
  relying on one. If it doesn't, `simple` plus normalization plus trigram is the fallback.
- **Cross-script matching needs explicit aliases, not transliteration.** Add
  `search_aliases text[]` to `brands` and `products`, editable in the admin, seeded with
  the common Arabic spellings customers actually use (`سيرافي`, `لاروش بوزيه`, `اورديناري`).
  Automatic transliteration is unreliable in both directions; a curated alias list is
  honest and it works.

Test it against deliberately misspelled real brand names, in both scripts, before you
call it done.

### 6.3 RLS — read this part twice

RLS is the entire security model here. A Vite or Next client ships the anon key to the
browser; the database is the only thing standing between a stranger and every order in
the table.

- Public read on active catalog rows only. Inactive products are not browsable.
- **Guest checkout must work.** Anonymous insert into `orders` and `order_items`,
  but anonymous `SELECT` on orders is forbidden. Order lookup happens through a
  `SECURITY DEFINER` RPC keyed on `access_token`, or on order number + phone. Never an
  open select policy on orders.
- `payment_proofs`: insert allowed tied to a valid recent order; **select is admin-only.**
- `profiles`: self read and update. Role changes are admin-only — a customer must not be
  able to promote themselves to admin by updating their own row. This is the single most
  common RLS hole in Supabase projects. Get it right.
- Admin checks go through a `SECURITY DEFINER` helper function, not a client-side flag.
- The **service-role key never touches client code.** If you need it, it lives in an
  Edge Function or a server route. When you're done, grep the production build output
  for it and show me the empty result.

Write actual tests: prove anon cannot read another customer's order, prove a customer
cannot self-promote to admin, prove anon cannot read the payment-proofs bucket.

### 6.4 Storage buckets

| Bucket | Access | Contents |
|---|---|---|
| `product-images` | public read | product and variant photography |
| `brand-logos` | public read | brand marks |
| `payment-proofs` | **private, signed URLs, admin read only** | customer payment screenshots |
| `site-media` | public read | hero video/frames, banners |

Payment proofs contain bank references and customer names. Private is not optional.

---

## 7. PHASE 4 — CHECKOUT (the thing that decides whether this makes money)

### 7.1 Cart, wishlist, likes

- **Guest-first, localStorage-backed.** Cart, wishlist, and likes all work with zero
  auth. This is a hard requirement — no login wall anywhere near the buy path.
- Login is available and optional, purely so a returning customer gets her cart on
  another device.
- **On login, merge — never overwrite.** Local cart ∪ server cart, quantities summed,
  no duplicate lines, nothing lost in either direction. Write a test for it. This
  breaks in almost every implementation and customers notice immediately.
- Adding to cart never navigates away. A quiet confirmation, cart count updates, she
  keeps browsing.
- Handle localStorage being unavailable (private mode, storage full) without crashing.

### 7.2 The order form — six fields, and that's the ceiling

| Field | Notes |
|---|---|
| Full name | One field. Not first + last. |
| Phone | Egyptian mobile, 11 digits starting `01`. Validate the format, show the error next to the field, allow paste with spaces or `+20`. Add a "this is my WhatsApp" checkbox. |
| Governorate | Select, all 27. Selecting it sets the shipping fee immediately and visibly. |
| Area / district | Text or dependent select. |
| Address | **One freeform textarea.** Egyptian addresses do not fit structured fields — building, floor, apartment, landmark, all of it goes here. Do not build a five-field address form. |
| Payment method | §7.3 |

Plus an optional order note. **That's it.**

Explicitly **not** collected: email, postcode, second phone, date of birth, gender,
"confirm your phone number," company name, or an account password. If you find yourself
wanting one of these, the answer is no.

Guest checkout is one page. Not a wizard, not three steps with a progress bar.

### 7.3 Payment methods

**Cash on delivery.** Select it, place the order, done. Show the COD fee if there is one.

**InstaPay / mobile wallet (Vodafone Cash, Etisalat Cash, Orange Cash).** This is a
manual-verification flow and the UX has to carry the customer through it:

1. Order is created first, in `unpaid` status, with a short order reference.
2. Show the destination handle/number with a **one-tap copy button** and the **exact
   amount**, both large enough to read on a phone in one glance.
3. She switches to her banking app, transfers, comes back.
4. She uploads a screenshot — **or** taps a WhatsApp deep link that opens a prefilled
   message containing her order number and total. Support both. Real Egyptian stores
   run exactly this pattern and many customers prefer WhatsApp.
5. Order moves to `proof_submitted`. She gets a clear confirmation that her order exists
   and is awaiting confirmation — not a dead end.
6. Admin verifies. Only then does fulfillment start.

Implementation details that will bite you:

- **Accept HEIC.** Egyptian iPhone users upload HEIC screenshots. Convert or render it
  server-side. If you only accept JPEG/PNG you will silently lose a chunk of orders.
- **Compress client-side before upload.** A raw 5MB phone screenshot over Egyptian
  mobile data is a 30-second upload and an abandoned order. Target under 500KB.
- Show real upload progress. Handle failure with a retry that doesn't lose the order.
- Let her come back later via her order link and upload the proof then. Not everyone
  transfers immediately.

### 7.4 Be honest about the fraud surface

Screenshot verification is forgeable and you should build accordingly:

- Nothing ships until an admin explicitly marks payment `verified`.
- Every order carries a unique reference the customer is told to include in the transfer.
- The admin verification screen shows the screenshot, the expected amount, and the order
  reference **side by side** so a mismatch is obvious in one look.
- Log every status change with who did it and when. Immutable audit trail.
- Flag repeat phone numbers with rejected proofs.

Say so plainly in the admin UI: this is a manual check, and the person doing it is the
control.

---

## 8. PHASE 5 — STOREFRONT

### 8.1 Information architecture

Every storefront route is locale-prefixed (§13.1). `/` redirects by `Accept-Language`
with a persisted override.

```
/{locale}/                        home            locale ∈ { ar, en }
/{locale}/shop                    all products, filters + sort
/{locale}/c/<category>            category
/{locale}/b/<brand>               brand page — logo, story, its products
/{locale}/brands                  all brands, searchable grid
/{locale}/p/<product-slug>        product detail        ← one Latin slug, both locales
/{locale}/offers                  priority section, see §8.2
/{locale}/concern/<concern>       shop by skin concern
/{locale}/search?q=               results
/{locale}/cart
/{locale}/checkout
/{locale}/order/<access_token>    guest order status + late proof upload
/{locale}/account                 optional: orders, addresses, wishlist
/{locale}/consultation            free consultation
/admin/*                          §11 — locale-switchable, not locale-routed
```

### 8.2 Home page sections, in priority order

1. **Announcement bar** — free shipping threshold. Dismissible, remembers dismissal.
2. **Header** — logo, search, wishlist, cart, account. Mobile: menu + search + cart.
3. **Hero** — the signature moment. §9.
4. **Offers & discounts** — *the* priority section per my brief. Real computed savings,
   legible badges, honest strikethrough pricing. Not a carousel that auto-rotates past
   the thing she wanted to read.
5. **Shop by brand** — logo grid. §8.5. Horizontally scrollable on mobile with a real
   scrollbar affordance, not a mystery-meat swipe.
6. **Shop by category** — Skincare, Makeup, Sun Care, Fragrance, Hair, Body. With live
   product counts, like the reference does. Counts build trust in catalog depth.
7. **New arrivals**
8. **Best sellers / trending**
9. **Shop by concern** — acne, pigmentation, dryness, aging, sensitivity. This is the
   section that separates a cosmetics store from a generic shop, and it feeds §10.
10. **Bundles & sets**
11. **Free consultation band** — §10.
12. **Footer** — policies, contact, socials, payment methods.

The admin controls which of these show, in what order, and what feeds them (§9).
Hardcoding this list into JSX means the owner calls me every time she wants a change.

### 8.3 Product card

Brand name, product name, price, strikethrough compare-at when discounted, discount
badge, shade/size chips, wishlist heart, and add-to-cart. Reserve the image space so
nothing shifts when it loads — CLS budget is hard.

Variant range pricing when variants differ: `From LE 65`. Out-of-stock variants show as
disabled chips, not hidden — she needs to know it exists and is coming back.

### 8.4 Product detail

Gallery with pinch-zoom on mobile. Variant selection that swaps image and price without
a page reload. Ingredients and how-to-use in progressive disclosure, not a wall.
Shipping estimate by governorate. Related products from the same brand and the same
concern. A visible path to the free consultation for "is this right for my skin."

### 8.5 Brand logo pipeline

Download each brand's logo and store it in the `brand-logos` bucket. Rules:

- **Official sources only** — brand press kits, official sites, official CDNs. Do not
  scrape random image search results. You'll end up with a resized 2014 JPEG with
  artifacts sitting next to a crisp SVG and the grid will look amateur.
- **Prefer SVG.** Where only raster exists, get the highest resolution available and
  export WebP at 2× the display size.
- Normalize: consistent padding, consistent optical weight, transparent background,
  same bounding box. A logo grid where every mark is a different visual size is the
  fastest way to look cheap. This is manual work per logo — do it.
- Store the source URL and retrieval date in the `brands` row.
- Provide a fallback for missing logos: brand name set in the display face, not a
  broken-image icon.
- Alt text is the brand name.

**Legal note, briefly:** brand logos are trademarks. Using them to identify genuine
products you actually stock is normal retail practice, but keep them accurate,
unmodified, and don't arrange them to imply an official partnership or endorsement you
don't have. If a brand asks you to remove theirs, remove it. Build the admin so swapping
or removing a logo takes ten seconds.

### 8.6 Search

Instant suggestions as she types, debounced. Group results: brands first, then products,
then categories. Typo-tolerant (§6.2). Recent searches. Empty state that suggests
popular brands instead of shrugging. Full results page with the same filters as `/shop`.

On mobile, search is a full-screen sheet with the keyboard up and focus already in the
field. Not a tiny inline input.

---

## 9. PHASE 6 — THE HERO (the signature element)

I want the visitor to see skin go from a rough state to a good state. **Interactive, not
an ad.** No brand logos in it, no price, no "shop now" overlay competing with itself.

**Technique — my strong recommendation: a canvas image sequence, not a video.**
Scroll-scrubbed `<video>` is notoriously unreliable on mobile Safari, which is a large
share of this audience. Instead: 16–24 pre-rendered WebP frames drawn to a canvas,
driven by scroll position or by a drag handle she controls. Preload the first frame as a
static poster so LCP doesn't wait on the sequence. Degrade to a single still image on
`prefers-reduced-motion`, on slow connections, and if the sequence fails to load.

Research it and if you find something better that hits the §12 budget, use that and tell
me why. What I will not accept: a 4MB autoplaying video that makes the page feel broken
on 3G.

**Honesty constraint, and I mean this:** a before/after skin transformation is a claim.

- If it's a real customer, you need her written consent on file before it ships.
- If it's stock or generated imagery, label it as illustrative. Visibly, not in 9px grey.
- No copy claiming any product cures, treats, or clears anything. "Helps," "supports,"
  "designed for" — and nothing that reads as a medical promise.
- The consultation (§10) is product guidance, not medical advice, and should say so once,
  plainly, without turning into a legal wall.

Getting this wrong is a real advertising-standards problem, not a theoretical one. Build
it so we can defend it.

---

## 10. PHASE 7 — FREE CONSULTATION (الاستشارات المجانية)

A persistent, sticky way to reach the owner for free product advice.

- Sticky on mobile, positioned so it never covers the add-to-cart button or the bottom
  nav. Test that specifically — this is the most common way this pattern breaks.
- WhatsApp deep link as primary (`wa.me` with a prefilled message), tel: as secondary.
- On a product page, prefill the message with the product name so she doesn't have to
  explain what she's looking at.
- Bilingual label: **الاستشارات المجانية** / "Free consultation."
- A `/consultation` page with a short form (name, phone, concern, preferred contact) that
  writes to `consultation_requests` and shows up in the admin inbox.
- Dismissible, and it stays dismissed.

This is a genuine differentiator against Shein-style shopping and it deserves real design
attention, not a floating green circle in the corner.

---

## 11. PHASE 8 — ADMIN DASHBOARD (`/admin`)

The owner runs the business from here, on a phone as often as a laptop. Build it
responsive, not desktop-only.

### 11.1 Auth — "simple creds" done properly

I asked for simple admin credentials. Here's what that means and doesn't mean:

**Yes:** one email + password login at `/admin`, no SSO, no 2FA, no invitation flow.
**Absolutely not:** a hardcoded password compared in client-side JavaScript.

A Vite or Next client bundle is readable by anyone with devtools. A hardcoded admin
password is a public admin password. Use Supabase Auth with one admin user, a
`profiles.role = 'admin'` check enforced in **RLS policies on the server**, not just a
route guard in React. The route guard is UX; RLS is security. Build both.

Session persistence so she isn't logged out constantly. Log out available and obvious.

### 11.2 Scope

**Orders** (the screen she lives in):
- Filterable list plus a board view by fulfillment status.
- Payment verification: screenshot, expected amount, and order reference side by side.
  Verify / reject with a required note on reject.
- Status transitions in one tap. Bulk actions for status.
- WhatsApp-the-customer button with a prefilled order-status message.
- Printable pack slip.
- Full audit trail per order.

**Catalog:**
- **Every text field is an EN/AR pair** with a tab or side-by-side toggle, and a visible
  "missing Arabic" indicator on the row and in the list view. The owner should be able to
  see at a glance which products aren't translated yet — not find out when a customer does.
- The admin UI itself is locale-switchable and works correctly in RTL. She's Egyptian;
  don't assume she wants to run her business in English.
- Products CRUD with variants inline. Drag-and-drop image upload, reorderable.
- Bulk price and stock editing — she will not click into 400 products one at a time.
- Brands CRUD with logo upload and the normalization from §8.5.
- Categories CRUD with drag ordering and parent nesting.

**Merchandising:**
- Offers builder: pick type, value, scope, window. Live preview of the resulting badge
  and computed price. She must be able to see what the customer will see.
- Homepage control: toggle sections, reorder them, choose what feeds each, upload banners,
  set the hero media.

**Operations:**
- Shipping zones: fee and ETA per governorate.
- Settings: all of §6.1's settings table.
- Consultation inbox with status.

**Dashboard landing:** today's orders, revenue, count awaiting payment verification,
low-stock list. Four numbers she checks in the morning. Not a wall of charts.

Keep every destructive action confirmed and every list paginated. Empty states tell her
what to do next.

---

## 12. PERFORMANCE & RESPONSIVENESS BUDGET

Non-negotiable, measured on throttled mobile:

| Metric | Budget |
|---|---|
| LCP | < 2.5s on simulated 4G |
| CLS | < 0.1 |
| INP | < 200ms |
| Lighthouse mobile performance | ≥ 90 on home, category, and product pages |
| Initial JS (gzipped) | Justify anything over 200KB |

- **Mobile-first, genuinely.** Write the mobile layout first, then add breakpoints up.
  Not a desktop grid with `md:` overrides bolted on.
- Verified at **375, 390, 768, 1024, 1440** px. Zero horizontal scroll at any of them.
- Also verified at 200% browser zoom and with OS text scaling up — text must reflow
  without clipping. This is where "responsive" designs usually fall apart.
- All imagery WebP or AVIF, correct `srcset`, explicit dimensions, lazy below the fold.
- Every background image responsive with an art-directed mobile crop. A desktop hero
  crop scaled down on a phone shows nothing useful.
- Touch targets ≥ 44×44px with ≥ 8px spacing.
- Never rely on hover alone to reveal anything.
- Long product and brand lists virtualized.

---

## 13. BILINGUAL AR/EN + RTL — DECIDED, AND STRUCTURAL

**Decision: fully bilingual Arabic and English, with real RTL and LTR handling.** Both
directions are first-class. This is settled — don't propose an English-only shortcut.

Build this from the first component. Retrofitting RTL is brutal and always leaves a tail
of broken screens. Every rule below applies from commit one, including in the admin.

### 13.1 Locale routing

- Path-prefixed locales: `/ar/...` and `/en/...`. Both indexable, each with `hreflang`
  alternates and a self-referencing canonical. This is what earns organic traffic in two
  languages; a cookie-only switcher gets you one indexable version of the site.
- **My lean: Arabic is the default locale** for an Egyptian store. Redirect `/` by
  `Accept-Language` with a persisted override. Argue it if you disagree.
- **One canonical Latin slug per entity, used in both locales.** `/ar/p/cerave-foaming-cleanser`
  and `/en/p/cerave-foaming-cleanser`. Per-locale Arabic slugs mean percent-encoded URLs
  that break when pasted into WhatsApp — which is exactly how these links get shared.
- The language switcher stays on the current page. Switching locale on a product page
  lands on the same product, not the home page.

### 13.2 Direction must be correct before first paint

`<html lang dir>` is set **server-side**, from the URL. If direction is applied after
hydration, the whole layout visibly flips on load — a full-page jump, on every visit,
straight into your CLS budget.

This is a real argument in the §5 stack decision. If you ship a Vite SPA, you must solve
this at the HTML level (per-locale entry HTML or prerendering), not with a `useEffect`.
Weigh it accordingly.

### 13.3 Logical properties, enforced

Physical direction properties are banned in component code. Use logical ones everywhere:

| Banned | Use |
|---|---|
| `ml-*` `mr-*` | `ms-*` `me-*` |
| `pl-*` `pr-*` | `ps-*` `pe-*` |
| `left-*` `right-*` | `start-*` `end-*` |
| `text-left` `text-right` | `text-start` `text-end` |
| `rounded-l-*` `rounded-r-*` | `rounded-s-*` `rounded-e-*` |
| `border-l-*` `border-r-*` | `border-s-*` `border-e-*` |
| `margin-left` `padding-right` (CSS) | `margin-inline-start` `padding-inline-end` |

**Enforce it in CI**, not in code review. An ESLint rule or a grep gate over `src/**`
that fails the build on directional class names. Left unenforced, this rots within a week
and you get a site that's 90% mirrored — which looks worse than not mirroring at all.

Document the narrow, deliberate exceptions in `docs/DECISIONS.md`.

### 13.4 What does NOT mirror

Getting this wrong is the difference between a site that feels Arabic-native and one that
feels machine-flipped.

**Mirrors:** back/forward arrows, breadcrumb chevrons, carousel prev/next, send icons,
undo/redo, progress direction, list indentation, drawer and sheet slide direction,
alignment of everything.

**Does not mirror:** logos and brand marks, media play buttons, checkmarks, numbers,
prices, phone numbers, Latin brand names, product SKUs, clock icons, and any icon
depicting a physical object (magnifier, shopping bag, camera).

### 13.5 The gotchas that will actually bite you

Logical properties don't cover these. Handle each explicitly:

- **`transform: translateX()`** — every slide-in animation. The mobile nav sheet, the cart
  drawer, and the variant sheet must slide from the correct edge. Sign-flip by direction.
- **Box shadows** — `box-shadow: 4px 4px` doesn't mirror. Use symmetric shadows or an
  explicit RTL override.
- **Gradients** — `linear-gradient(to right, …)` doesn't mirror. Handle it or go symmetric.
- **Horizontal scroll containers** — `scrollLeft` behaves inconsistently across browsers
  in RTL (negative values in some, reversed in others). The brand logo strip and any
  scroll-snap carousel need testing in both directions in Chrome *and* Safari. This is
  the single most common RTL bug in production e-commerce.
- **`background-position`**, text-overflow ellipsis side, and form validation icon
  placement all need checking.

### 13.6 Bidirectional text

Mixed Arabic and Latin in one string is where naive implementations produce visible
garbage — punctuation jumps to the wrong end of the line.

- Wrap embedded LTR runs in `<bdi>` or `dir="ltr"` spans: prices, phone numbers, SKUs,
  volumes (`50 ml`), and Latin brand names inside Arabic sentences.
- `"CeraVe مرطب مرطب للوجه 50 ml"` must render correctly. Test exactly this shape.
- **Never concatenate translated strings.** `t('added') + productName` breaks in Arabic
  because word order differs. ICU MessageFormat with named placeholders, always.

### 13.7 Arabic pluralization

Arabic has **six** plural categories: zero, one, two, few, many, other. A ternary on
`count === 1` is wrong in Arabic, and it's wrong in a visible place — the cart badge.

Use ICU plural rules (`Intl.PluralRules`, or i18next's `_zero _one _two _few _many _other`
suffixes). Test the cart and results counts at 0, 1, 2, 3, 11, and 100. All six branches
need real translations.

### 13.8 Numerals and money

Egypt uses Western digits (`0-9`), not Eastern Arabic-Indic (`٠-٩`). Lock this down:

- **`Intl.NumberFormat('ar-EG')` defaults to Arabic-Indic digits.** You must explicitly
  request Latin: `'ar-EG-u-nu-latn'` or `{ numberingSystem: 'latn' }`. Miss this and every
  price on the Arabic site renders in digits your customers don't expect to see on prices.
- One `formatPrice()` helper, one `formatPhone()`, one `formatDate()`. Same output shape
  in both locales — `LE 1,250` is `LE 1,250` in Arabic too. Prices are not a place for
  locale creativity, and identical formatting means screenshots and WhatsApp messages
  match the site.
- Phone inputs stay LTR with LTR text alignment even in RTL layout, because that's how
  people read a phone number they're typing.

### 13.9 Arabic typography

See §4.2 — the Arabic constraints there are load-bearing, especially the letter-spacing
one. Read them before choosing a face.

### 13.10 Content and translation coverage

- No hardcoded user-facing strings in JSX. Ever. Enforce with a lint rule — this is the
  gate that keeps bilingual from rotting into half-translated.
- Fallback: missing Arabic falls back to English rather than rendering empty. Never show
  a blank product name.
- **Product names stay in English by default** — that's how customers search for them and
  how the brand prints them. `name_ar` is for when a real Arabic name exists, not for a
  transliteration nobody uses.
- Category names, concern labels, UI copy, policies, error messages, empty states, email
  and WhatsApp templates all need real Arabic. Machine-translated beauty copy reads badly
  and undermines the premium positioning — if there's no human writing it, tell me now.
- Untranslated content is visible in the admin (§11.2), not discovered by a customer.

---

## 14. CLEAN CODE & ARCHITECTURE

This has to be maintainable by someone who isn't you, six months from now. Treat the
following as requirements, not aspirations.

### 14.1 Feature-based structure, not type-based

Do not put `components/`, `hooks/`, `utils/`, `types/` at the top level and let each grow
to 200 unrelated files. Organize by feature, colocate everything a feature owns:

```
src/
  features/
    catalog/      { api/  components/  hooks/  types.ts }
    cart/
    checkout/
    search/
    consultation/
    admin/
      orders/  products/  brands/  promotions/  settings/
  shared/
    ui/           design-system primitives only
    lib/          formatting, validation, state machines
    i18n/
  app/ (or routes/)
```

`shared/` is for genuinely cross-feature code. If something lives there and only one
feature imports it, move it back into that feature.

### 14.2 Layering — no component touches Supabase

Components never import the Supabase client. Each feature owns a data-access module
(`features/catalog/api/products.ts`) that is the only thing that talks to the database.
Components consume hooks; hooks consume the data layer.

Two reasons this matters here: the RLS surface becomes auditable in one place per feature,
and a schema change touches one file instead of eighty components.

**Map DB rows to domain types at that boundary.** Generate types from the database
(`supabase gen types typescript`), but don't let `snake_case` DB shapes leak into JSX.
Once `product.compare_at_price_egp` is referenced in 40 components you can never rename
a column again.

### 14.3 One source of truth for the things that break money

Each of these exists in exactly one file, is unit-tested, and is imported everywhere:

- **Price and promotion calculation.** Discount stacking, bundle logic, effective price.
  One function. Tested against edge cases: overlapping promotions, expired windows,
  zero stock.
- **Order status transitions**, as an explicit state machine with an allowed-transitions
  map. Not `if (status === 'x' && ...)` scattered across the admin. Storefront and admin
  both read the same machine.
- Price/phone/date formatting (§13.8), Egyptian phone validation, the 27 governorates,
  free-shipping threshold logic.

**Order totals are recomputed server-side at order creation.** A Postgres function or an
Edge Function is the authority. The client's total is a display value, never the one
that gets written. Anyone can edit a request body — if the server trusts the client's
number, the store sells at whatever price the customer types.

### 14.4 Validation at every boundary

Zod (or equivalent) schemas for: form input, every API/RPC response, and environment
variables. **Parse, don't validate** — the parsed output is the typed value you use.

Env vars validated at boot with a clear failure message. A missing Supabase URL should
crash immediately with a useful error, not produce a blank page and a network 404.

### 14.5 Standards

- **TypeScript strict. No `any`.** No `@ts-ignore` without a comment naming the reason.
- No business logic in components. If a component computes a price, it's in the wrong place.
- Errors are typed domain errors, surfaced to the user with something actionable.
  `catch (e) { console.log(e) }` is not error handling.
- Server state through a real data-fetching library (TanStack Query or the framework's
  equivalent) with sane cache keys. Not `useEffect` + `useState` fetching.
- No barrel-file re-export chains — they create circular imports that take a day to unwind.
- A component past ~250 lines is a smell. Not a hard rule, but look at it.
- No commented-out code, no dead files, no `TODO` without an issue reference.
- Conventional commits. Small, reviewable increments.
- Prettier + ESLint + `tsc --noEmit` in CI and in a pre-commit hook. A red build blocks.

### 14.6 Tests — the ones that matter, not coverage theater

Don't chase a percentage. Test the things whose failure costs money or trust:

- Price and promotion calculation
- Cart merge on login (§7.1) — the classic silent data-loss bug
- Order state machine transitions, including the illegal ones
- RLS policies (§6.3): anon reading others' orders, customer self-promoting to admin,
  anon reading payment proofs — all must fail
- Arabic pluralization at 0/1/2/3/11/100 and Latin-digit price formatting in `ar`
- Egyptian phone validation, including paste with spaces and `+20`
- One end-to-end happy path: product → cart → guest checkout → order created, run in
  both locales and both directions

### 14.7 Documentation that's actually useful

- `README.md` — a stranger clones it and is running locally in under ten minutes.
- `docs/DECISIONS.md` — §0.3.
- `docs/ARCHITECTURE.md` — the layering, where things live, and the boundaries above.
- `supabase/schema.sql` and `supabase/seed.sql` — one paste each (§6).

---

## 15. DEFINITION OF DONE

Don't tell me it's finished until you've actually run these:

**Design**
- [ ] `design-system/<slug>/MASTER.md` exists, and every color and type value in the
      code traces back to it
- [ ] Design plan was written, self-critiqued against §4.4, and revised — show me what
      you changed
- [ ] Not one item from the §4.4 banned list is present
- [ ] The signature element exists and you can say in one sentence why it's memorable

**Function**
- [ ] Guest completes an order in under 60 seconds from a product page, on a phone
- [ ] Cart, wishlist, and likes survive a reload with no login
- [ ] Login merges local and server state with no loss and no duplicates (tested)
- [ ] All three payment paths work end to end, including HEIC upload
- [ ] Guest can reopen `/order/<token>` and upload proof late
- [ ] Search finds CeraVe from "cera ve", "ceravee", and "سيرافي"
- [ ] Admin: order → verify proof → shipped in ≤ 3 clicks
- [ ] Admin can add a brand with logo, a product with 3 variants, and an offer, and see
      all three live on the storefront without a deploy

**Bilingual & RTL**
- [ ] Every check in this list re-run in **both** locales and **both** directions
- [ ] `dir` is correct before first paint — no visible flip on load, in either locale
- [ ] CI gate rejects directional Tailwind classes (`ml-`, `pr-`, `left-`, `text-right`…)
- [ ] Nav sheet, cart drawer, and every slide animation open from the correct edge in RTL
- [ ] Brand logo strip scrolls correctly in RTL in **both** Chrome and Safari
- [ ] `"CeraVe مرطب للوجه 50 ml"` renders with correct punctuation placement
- [ ] Cart count correct in Arabic at 0, 1, 2, 3, 11, 100 — all six plural forms
- [ ] Prices show Latin digits in Arabic (`LE 1,250`, not `١٢٥٠`) everywhere
- [ ] Lint gate catches hardcoded user-facing strings in JSX
- [ ] Language switcher stays on the current page, including on a product page
- [ ] `hreflang` alternates and per-locale canonicals present and correct
- [ ] Nothing on the untranslated-fallback path renders empty
- [ ] Admin usable end to end in Arabic, and flags missing translations

**Quality**
- [ ] Lighthouse mobile ≥ 90 on home, category, product — screenshots, not claims
- [ ] Zero horizontal scroll at 375 / 390 / 768 / 1024 / 1440, in both directions
- [ ] Full purchase path completable keyboard-only, focus visible throughout
- [ ] Every text/background pair ≥ 4.5:1 (3:1 for large) — show the audit
- [ ] `prefers-reduced-motion` verified on the hero
- [ ] RLS tests pass: anon can't read others' orders, customer can't self-promote to
      admin, anon can't read payment proofs
- [ ] Order totals recomputed server-side — prove a tampered client total is rejected
- [ ] `grep` the production bundle for the service-role key — show the empty result
- [ ] TypeScript strict, no `any`, build clean

**Architecture**
- [ ] No component imports the Supabase client (§14.2) — grep and show it
- [ ] Price/promotion logic exists in exactly one tested file
- [ ] Order status transitions come from one state machine, shared by both surfaces
- [ ] §14.6 tests all pass
- [ ] `README.md`, `docs/DECISIONS.md`, `docs/ARCHITECTURE.md` written and current

**Then run the skill's own pre-delivery checklist from `references/pro-rules.md` and
paste the result.**

---

## 16. HOW TO START

1. Ask me the §0.2 blanks. One message, all of them.
2. Phase 0: verify Python and Node, install the skill, read its two reference files.
3. Make the §5 stack decision. Write it in `docs/DECISIONS.md` with rejected alternatives.
4. Phase 1: run the design system, persist it, run the domain and stack searches, write
   the design plan, critique it, revise it. **Show me the plan before you build.**
   The plan must cover Arabic type and the all-caps problem in §4.2 — not defer them.
5. Scaffold the i18n layer, the locale routing, the `dir` handling, and the CI gate on
   directional classes (§13.3) **before** the first component. Everything after that gets
   built bilingual by default instead of being retrofitted.
6. Write `docs/ARCHITECTURE.md` and set the §14.1 folder structure up front, so the shape
   is decided once rather than emerging by accident.
7. Then: schema → seed → storefront skeleton → checkout → admin → polish.
8. Ship in vertical slices I can actually click, **in both locales**. A working home page
   and product page in AR and EN beats forty half-built components.

If any instruction in this brief fights another one, or fights something you find in the
skill's guidelines, say so and propose the resolution. Don't guess and don't silently
pick one.

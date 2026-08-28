# JALA — Design Plan

**Status:** awaiting owner review (BRIEF §16.4: "Show me the plan before you build")
**Sources:** owner reference photo (sampled seeds, BRIEF §4.1) · `design-system/jala/MASTER.md` · ui-ux-pro-max searches (2026-08-28) · contrast audit (scratchpad `contrast.py`, all ratios below are computed, not estimated)

---

## 1. Positioning

K-beauty–first premium store for Egypt, mobile-first, bilingual AR/EN. The feel: a calm,
blush-washed space where products look like skincare, not like a discount grid — Shein's
*speed* with none of Shein's *noise*.

## 2. Palette — from the owner's photo, verified

The photo is the authority: the soft pink of the dress and umbrella is the **dominant
atmosphere color**; the badge magenta is the **action color**. The skill proposed
dark+gold "E-commerce Luxury" — rejected: it's the template answer for any luxury shop
and ignores the brand photo. The skill's beauty palette (`#EC4899` + lavender) was also
rejected: lavender accent walks straight toward the banned purple-pink territory; but it
independently validated our surface tint (its `#FDF2F8` ≈ our sampled `#FDF2F7`).

| Token | Hex | Role | Contrast (computed) |
|---|---|---|---|
| `--brand` | `#C81169` | CTAs, links, active states, sale prices, badges | white on it 5.61:1 ✓ · on white 5.61:1 ✓ · on `--surface-blush` 5.14:1 ✓ |
| `--brand-pressed` | `#A50E56` | hover/pressed | white on it 7.51:1 ✓ |
| `--blush` | `#F2ABCE` | decorative surfaces only: hero wash, swatches, illustration fills. **Never text, never a CTA** | ink on it 9.37:1 ✓ |
| `--surface-blush` | `#FDF2F7` | section backgrounds, card fills — the site's ambient color | ink on it 15.67:1 ✓ |
| `--ink` | `#2A1520` | text — warm plum near-black | on white 17.12:1 ✓ |
| `--ink-2` | `#6B5460` | secondary text | on white 6.86:1 ✓ · on `--surface-blush` 6.28:1 ✓ |
| `--success` | `#1E7A55` | in-stock, payment verified — muted pine, harmonizes with magenta | on white 5.29:1 ✓ |
| `--warning` | `#8A5A00` | awaiting verification | on white 5.93:1 ✓ |
| `--destructive` | `#B3261E` | errors, rejections | on white 6.54:1 ✓ |

**Hard rules:** neon green `#68FF34` from the photo is marketing markup, not brand — banned.
`--brand` text on `--blush` is 3.07:1 — allowed only ≥ 24px display sizes, never body/UI.
No gradients between brand colors (BRIEF §4.4 mush ban) — magenta is always flat and confident.
All values live as CSS variables; raw hex in a component is a build defect.

**Admin shares this palette** on quiet neutral surfaces (white/stone cards, ink text,
magenta primary actions, the three status colors doing the real work). The skill's dark
IoT dashboard palette and Fira Code headings were rejected — the owner runs a beauty
business, not a server rack. Its **density-8 spacing scale is kept** (that's why the
admin pass ran).

## 3. Typography — Arabic decided first, not last

| Role | Latin | Arabic | Why |
|---|---|---|---|
| Display (headings, brand moments) | **Cormorant** 500/600 | **Reem Kufi** 500/600 | Cormorant is the skill's endorsed luxury serif; Reem Kufi (from the skill's Arabic search) is a geometric Kufi with real display presence — both are "drawn," neither is a default |
| Body + UI (everything else) | **IBM Plex Sans** | **IBM Plex Sans Arabic** | Designed as siblings by the same foundry — the strongest possible answer to BRIEF §4.2's optical-parity requirement. Not Inter. |
| Prices/data | Plex Sans with `font-feature-settings: "tnum"` | same (Latin digits per §13.8) | tabular figures stop price columns and cart totals from wobbling; no third family needed |

**Arabic rules (load-bearing, from BRIEF §4.2/§13.9):**
- `letter-spacing: 0` forced on every Arabic element — tracking disconnects joined letterforms. The type scale defines tracking per-script, not globally.
- Arabic body `line-height: 1.75` vs Latin `1.5`; Arabic gets `font-size: 1.0625em` optical bump at parity points.
- **No-uppercase device:** Latin eyebrow labels use letterspaced small caps; the Arabic
  equivalent hierarchy device is **Reem Kufi 600 at the same size in `--brand`** — weight
  + color carry what caps can't. Decided here, not deferred.
- Fonts split by `unicode-range` so each locale downloads only its script; Arabic subset via Google Fonts `text=`/subset params; `font-display: swap` with size-adjusted fallback metrics to protect CLS.
- Cormorant is delicate: never below 20px, never for UI labels.

## 4. Layout concept

Mobile-first single column, `max-w-6xl` on desktop, MASTER's density-5 spacing scale
(4/8/16/24/32/48/64). White pages with `--surface-blush` section bands that alternate to
create rhythm without divider rules. Cards: white, radius 12px, `--shadow-sm`, lifting to
`--shadow-md` on hover — no glass, no blur washes (skill's "Liquid Glass" style rejected:
its own metadata says it's for Apple system chrome, and backdrop blur is a frame-budget
tax on mid-range Androids). Product grid 2-up on mobile, 4-up desktop, reserved image
boxes (4:5) for zero CLS. Section order per BRIEF §8.2, admin-reorderable.

Sticky mobile bottom bar: Home / Search / Consultation (الاستشارات المجانية) / Cart —
the consultation lives in the thumb zone as a first-class citizen, not a floating bubble,
and add-to-cart on PDP sits above it, never under it.

## 5. The signature element — "the reveal"

The hero is a **drag-controlled skin transformation**: 20 pre-rendered WebP frames drawn
to a canvas, scrubbed by a magenta drag handle (and by scroll on desktop), first frame
inlined as the LCP poster. She drags — skin goes from dull to glowing. Interactive, not
an ad: no logos, no price, no competing overlay. Reduced-motion, slow connections
(`Save-Data`/ECT), and load failure all degrade to the final-state still.
Labeled honestly: "توضيحي / Illustrative" in legible size (§9 honesty constraint) —
copy says "helps," never "cures."

**Why it's memorable in one sentence:** it's the site where you *drag her skin from tired
to glowing* — the product promise made physical, in one gesture, above the fold.

## 6. Motion

- The hero is the one orchestrated moment. Everything else is micro.
- Grid/section entrances: subtle scroll-reveal (fade + 12px rise, 350ms, `power1.out`,
  from the skill's Subtle tier) with 30ms stagger; exits at ~70% of entrance durations.
- MASTER's `back.out(1.4)` overshoot: storefront grids only; banned on admin data
  surfaces (the skill's own "Don't").
- Transform/opacity only; `prefers-reduced-motion` renders final states instantly;
  slide-ins (cart drawer, nav sheet) use direction-aware transforms that flip in RTL.

## 7. Iconography

Phosphor (`@phosphor-icons/react`), regular weight, one family everywhere; Heroicons only
as documented fallback. Decorative icons `aria-hidden`; icon-only buttons carry
`aria-label` in both locales. Object icons (magnifier, bag) don't mirror in RTL;
directional icons do (§13.4).

## 8. Self-critique against BRIEF §4.4 — what changed

1. **Body face was Montserrat** (skill's Cormorant+Montserrat pairing). That's the answer
   for *any* luxury store, and Montserrat has no Arabic sibling — the Arabic body would
   have been a visual stranger. → **Changed to IBM Plex Sans + IBM Plex Sans Arabic**;
   Cormorant kept for display where the luxury voice actually lives.
2. **Skill's dark+gold and pink+lavender palettes both discarded** — first ignores the
   brand photo, second flirts with the banned purple-pink adjacency. The owner's sampled
   palette is more distinctive than either, and it now carries computed contrast proof.
3. **Style search returned no usable match** (Skeuomorphism / "Nature Distilled" /
   3D-hyperrealism). Stated per skill protocol: no verified style row fits. "Nature
   Distilled" is literally the banned cream+terracotta AI tell. → Fallback direction is
   deliberate and custom: **blush-editorial** — quiet white/blush surfaces, flat confident
   magenta, one interactive showpiece.
4. **Eyebrow labels initially assumed all-caps.** Arabic has no uppercase — the device is
   now weight+color (Reem Kufi 600 in magenta), specified in §3, not deferred.
5. **Product-detail page override recommended WebGL/Three.js 3D** — rejected: a 4MB
   3D dependency on Egyptian mobile data violates the §12 budget the same way the banned
   autoplay video does.
6. **Offers section**: no auto-rotating carousel (banned by brief) — a horizontal
   scroll-snap rail with a visible scrollbar affordance and real computed savings.
7. **The one defensible risk:** the site's ambient color is *pink, not white* — most
   premium stores retreat to white; JALA commits to the blush wash from the photo. It's
   defensible because the contrast math holds on every surface (table above), and the
   magenta stays scarce so the pink reads calm, not candy.

## 9. Banned-list sweep (§4.4)

Cream+terracotta ✗ absent · near-black+acid accent ✗ absent · broadsheet hairlines ✗
absent · purple-pink gradients ✗ absent (magenta is flat) · emoji icons ✗ Phosphor SVG ·
numbered 01/02/03 markers ✗ absent · glassmorphic floats ✗ rejected with Liquid Glass ·
towel-model stock hero ✗ replaced by the reveal · uniform 300ms ease-in-out ✗ tiered
durations with faster exits.

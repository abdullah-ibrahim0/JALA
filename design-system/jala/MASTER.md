# Design System Master File

> **LOGIC:** When building a specific page, first check `design-system/pages/[page-name].md`.
> If that file exists, its rules **override** this Master file.
> If not, strictly follow the rules below.

---

**Project:** JALA
**Generated:** 2026-08-28 21:32:00
**Category:** E-commerce Luxury
**Design Dials:** Variance 4/10 (Balanced / Modern) | Motion 4/10 (Standard) | Density 5/10 (Standard)

> **RECONCILED 2026-08-28** against BRIEF §4.1 (owner-sampled brand palette) and
> `docs/DESIGN-PLAN.md`. The skill's original dark+gold palette, Cormorant/Montserrat
> pairing, and "Liquid Glass" style were superseded — rationale and contrast audit in
> `docs/DESIGN-PLAN.md` §2–§3 and `docs/DECISIONS.md` D-008. Spacing, shadows, pattern,
> motion, and checklists below remain the skill's output. This file is the single source
> of truth for storefront tokens.

---

## Global Rules

### Color Palette

| Role | Hex | CSS Variable |
|------|-----|--------------|
| Primary / Brand (CTA) | `#C81169` | `--color-primary` |
| On Primary | `#FFFFFF` | `--color-on-primary` |
| Primary Pressed | `#A50E56` | `--color-primary-pressed` |
| Blush (decorative surfaces only — never text, never CTA) | `#F2ABCE` | `--color-blush` |
| Background | `#FFFFFF` | `--color-background` |
| Surface Blush (section bands, tinted fills) | `#FDF2F7` | `--color-surface-blush` |
| Foreground / Ink | `#2A1520` | `--color-foreground` |
| Card | `#FFFFFF` | `--color-card` |
| Card Foreground | `#2A1520` | `--color-card-foreground` |
| Muted | `#FDF2F7` | `--color-muted` |
| Muted Foreground | `#6B5460` | `--color-muted-foreground` |
| Border | `#EBDCE4` | `--color-border` |
| Success | `#1E7A55` | `--color-success` |
| Warning | `#8A5A00` | `--color-warning` |
| Destructive | `#B3261E` | `--color-destructive` |
| On Destructive | `#FFFFFF` | `--color-on-destructive` |
| Ring | `#C81169` | `--color-ring` |

**Color Notes:** Owner-sampled brand palette (BRIEF §4.1). All working pairs pass
WCAG AA — computed audit in `docs/DESIGN-PLAN.md` §2. Hard rules: `#C81169` text on
`#F2ABCE` only at ≥24px display sizes (3.07:1); neon green `#68FF34` banned; no
gradients between brand colors — magenta is always flat.

### Typography

> **v2 (2026-08-29, owner-directed — DECISIONS D-012):** Plus Jakarta Sans (Latin) +
> Alexandria (Arabic), one family per script, weight carries hierarchy; pill buttons;
> blush page ground with white cards; plum footer. The serif pairing below is superseded.

- **Display (Latin):** Cormorant 500/600 — headings and brand moments only, never below 20px, never UI labels
- **Display (Arabic):** Reem Kufi 500/600
- **Body + UI (Latin):** IBM Plex Sans
- **Body + UI (Arabic):** IBM Plex Sans Arabic — sibling family, optical parity by design
- **Prices/data:** Plex Sans with `font-feature-settings: "tnum"`; Latin digits in both locales (BRIEF §13.8)
- **Mood:** luxury, refined, premium, bilingual-native

**Arabic type rules (load-bearing):** `letter-spacing: 0` on all Arabic text; Arabic body
line-height 1.75 (Latin 1.5) with a 1.0625em optical size bump; eyebrow-label hierarchy in
Arabic uses Reem Kufi 600 in `--color-primary` (weight+color), since `text-transform:
uppercase` does nothing in Arabic; fonts split by `unicode-range` per script;
`font-display: swap` with size-adjusted fallbacks.

**Google Fonts:** Cormorant · Reem Kufi · IBM Plex Sans · IBM Plex Sans Arabic
(loaded via `next/font` with per-script subsets, not a CSS `@import`)

### Spacing Variables

*Density: 5/10 — Standard*

| Token | Value | Usage |
|-------|-------|-------|
| `--space-xs` | `4px` / `0.25rem` | Tight gaps |
| `--space-sm` | `8px` / `0.5rem` | Icon gaps, inline spacing |
| `--space-md` | `16px` / `1rem` | Standard padding |
| `--space-lg` | `24px` / `1.5rem` | Section padding |
| `--space-xl` | `32px` / `2rem` | Large gaps |
| `--space-2xl` | `48px` / `3rem` | Section margins |
| `--space-3xl` | `64px` / `4rem` | Hero padding |

### Shadow Depths

| Level | Value | Usage |
|-------|-------|-------|
| `--shadow-sm` | `0 1px 2px rgba(0,0,0,0.05)` | Subtle lift |
| `--shadow-md` | `0 4px 6px rgba(0,0,0,0.1)` | Cards, buttons |
| `--shadow-lg` | `0 10px 15px rgba(0,0,0,0.1)` | Modals, dropdowns |
| `--shadow-xl` | `0 20px 25px rgba(0,0,0,0.15)` | Hero images, featured cards |

---

## Component Specs

### Buttons

```css
/* Primary Button */
.btn-primary {
  background: var(--color-primary); /* #C81169 */
  color: var(--color-on-primary);
  padding: 12px 24px;
  border-radius: 8px;
  font-weight: 600;
  transition: background-color 150ms ease, transform 150ms ease;
  cursor: pointer;
}

.btn-primary:hover {
  background: var(--color-primary-pressed); /* #A50E56 — 7.51:1, no opacity tricks */
  transform: translateY(-1px);
}

/* Secondary Button */
.btn-secondary {
  background: transparent;
  color: var(--color-foreground); /* #2A1520 */
  border: 1.5px solid var(--color-foreground);
  padding: 12px 24px;
  border-radius: 8px;
  font-weight: 600;
  transition: background-color 150ms ease;
  cursor: pointer;
}
```

### Cards

```css
.card {
  background: var(--color-card); /* white; sits on --color-surface-blush section bands */
  border-radius: 12px;
  padding: 24px;
  box-shadow: var(--shadow-md);
  transition: all 200ms ease;
  cursor: pointer;
}

.card:hover {
  box-shadow: var(--shadow-lg);
  transform: translateY(-2px);
}
```

### Inputs

```css
.input {
  padding: 12px 16px;
  border: 1px solid #E2E8F0;
  border-radius: 8px;
  font-size: 16px;
  transition: border-color 200ms ease;
}

.input:focus {
  border-color: var(--color-primary);
  outline: none;
  box-shadow: 0 0 0 3px #C8116933; /* visible ring, brand-tinted */
}
```

### Modals

```css
.modal-overlay {
  background: rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(4px);
}

.modal {
  background: white;
  border-radius: 16px;
  padding: 32px;
  box-shadow: var(--shadow-xl);
  max-width: 500px;
  width: 90%;
}
```

---

## Style Guidelines

**Style:** Blush Editorial (custom — the skill's "Liquid Glass" suggestion was rejected:
its own metadata scopes it to Apple system chrome, backdrop blur taxes mid-range Android
frames, and BRIEF §4.4 bans glassmorphic floats; the style-domain retry returned no
verified match, stated per skill protocol)

**Keywords:** blush-washed surfaces, flat confident magenta, generous whitespace, quiet
shadows, serif display voice, one interactive showpiece (the hero reveal)

**Key Effects:** alternating white / `--color-surface-blush` section bands instead of
divider rules; cards lift `--shadow-sm` → `--shadow-md` on hover; no blur, no glass, no
gradient washes

### Page Pattern

**Pattern Name:** Feature-Rich Showcase

- **Conversion Strategy:** Clear feature hierarchy. One key message per card. Strong CTA repetition.
- **CTA Placement:** Hero (sticky) + After features + Bottom
- **Section Order:** Hero (value prop) > Feature grid/cards (4-6) > Use cases or benefits > Social proof or logos > CTA

---

## Motion

**Stagger List** (Standard) — Trigger: load or scroll | Duration: 300-450ms | Easing: `back.out(1.4)`

```js
gsap.from('.grid-item', { opacity: 0, scale: 0.92, y: 16, duration: 0.4, stagger: { each: 0.06, from: 'start', grid: 'auto' }, ease: 'back.out(1.4)' });
```

**Framework notes:** grid: 'auto' lets GSAP infer rows/columns from a CSS grid layout for a natural wave stagger; Use matchMedia('(prefers-reduced-motion: reduce)') to skip non-essential motion and render the final state immediately

- ✅ Combine with from: 'center' for a bento-grid layout to draw the eye inward first
- ❌ Don't use back.out on dense data tables; the overshoot reads as sloppy on informational UI
- ⚡ Group DOM writes; avoid interleaving layout reads (getBoundingClientRect) between staggered tweens

---

## Anti-Patterns (Do NOT Use)

- ❌ Vibrant & Block-based
- ❌ Playful colors

### Additional Forbidden Patterns

- ❌ **Emojis as icons** — Use SVG icons (Heroicons, Lucide, Simple Icons)
- ❌ **Missing cursor:pointer** — All clickable elements must have cursor:pointer
- ❌ **Layout-shifting hovers** — Avoid scale transforms that shift layout
- ❌ **Low contrast text** — Maintain 4.5:1 minimum contrast ratio
- ❌ **Instant state changes** — Always use transitions (150-300ms)
- ❌ **Invisible focus states** — Focus states must be visible for a11y

---

## Pre-Delivery Checklist

Before delivering any UI code, verify:

- [ ] No emojis used as icons (use SVG instead)
- [ ] All icons from consistent icon set (Heroicons/Lucide)
- [ ] `cursor-pointer` on all clickable elements
- [ ] Hover states with smooth transitions (150-300ms)
- [ ] Light mode: text contrast 4.5:1 minimum
- [ ] Focus states visible for keyboard navigation
- [ ] `prefers-reduced-motion` respected
- [ ] Responsive: 375px, 768px, 1024px, 1440px
- [ ] No content hidden behind fixed navbars
- [ ] No horizontal scroll on mobile

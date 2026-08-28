# JALA — Architecture

One Next.js 16 (App Router) app serves both surfaces: the bilingual storefront under
`/{locale}/…` and the admin under `/admin` (cookie-switchable locale, not locale-routed).
Supabase is the backend; RLS is the entire security model (BRIEF §6.3).

## Layout

```
src/
  app/
    [locale]/            storefront routes (ar default, en) — root layout sets lang/dir
    admin/               admin routes — own root layout, role-guarded + RLS-enforced
    api/                 route handlers (only where a server secret or webhook demands one)
  features/              feature-owned code, colocated (BRIEF §14.1)
    catalog/  cart/  checkout/  search/  consultation/
    admin/{orders,products,brands,promotions,settings}/
      api/               the ONLY code that talks to Supabase for that feature
      components/        feature components (consume hooks, never Supabase)
      hooks/             TanStack Query hooks over the api/ layer
      types.ts           domain types (camelCase) mapped from DB rows at the boundary
  components/ui/         design-system primitives (shadcn-owned; edited copies are ours)
  shared/
    lib/                 format.ts, phone.ts, pricing.ts, order-status.ts, env.ts,
                         supabase/{client,server}.ts
    ui/                  fonts, cross-feature presentational bits
  i18n/                  routing.ts, request.ts, navigation.ts
  proxy.ts               Next 16 proxy (locale negotiation; excludes /admin, /api)
messages/                ar.json / en.json — every user-facing string, ICU MessageFormat
supabase/                schema.sql + seed.sql (single-paste each, idempotent)
scripts/                 check-rtl.mjs and other repo gates
design-system/           persisted ui-ux-pro-max output — source of truth for tokens
```

## Boundaries (enforced, not aspirational)

1. **Components never import Supabase.** Only `features/*/api/*` and `shared/lib/supabase/*`
   may. Verified by grep in review and CI (`§15` checklist).
2. **DB shapes stop at the api/ layer.** Rows are `snake_case`; domain types are
   `camelCase` and defined in `features/*/types.ts`. No `compare_at_price_egp` in JSX.
3. **Money logic lives in `shared/lib/pricing.ts` + `order-status.ts`** — unit-tested,
   imported by both surfaces. The server (Postgres function) recomputes order totals at
   creation; client totals are display-only.
4. **Every user-facing string** goes through next-intl (`react/jsx-no-literals` is an
   error in `src/app` and `src/features`). Prices/phones/dates only through
   `shared/lib/format.ts`.
5. **Direction:** logical CSS properties only (`scripts/check-rtl.mjs` fails the build
   otherwise); exceptions carry an inline `rtl-exempt: <reason>` and a DECISIONS entry.
6. **Server state** through TanStack Query; local UI state through Zustand
   (cart/wishlist persist to localStorage, guest-first per BRIEF §7.1).

## i18n & RTL

- Path locales `/ar`, `/en`; Arabic default. `<html lang dir>` rendered server-side from
  the URL segment — no post-hydration flip.
- `NEXT_LOCALE` cookie persists the switcher choice; `/` negotiates via cookie →
  Accept-Language → `ar`.
- One canonical Latin slug per entity in both locales.
- Admin reads the same messages with the cookie locale (see `src/i18n/request.ts`).

## Auth & security

- Guest checkout end-to-end; auth is optional (cart sync) and required only for `/admin`.
- Admin authorization = Supabase Auth session + `profiles.role='admin'` checked by a
  `SECURITY DEFINER` helper inside RLS policies. The React route guard is UX only.
- The service-role key exists nowhere in this repo. CI greps the client bundle for
  `service_role` on every build.

## Testing

- Unit (Vitest): pricing, order state machines, phone, formatting — in `shared/lib`.
- RLS tests: SQL-driven checks in `supabase/tests/` run against the project (anon can't
  read others' orders / proofs; customers can't self-promote).
- E2E (Playwright, later phase): product → cart → guest checkout in both locales.

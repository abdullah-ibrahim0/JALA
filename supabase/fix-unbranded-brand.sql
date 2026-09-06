-- JALA — hotfix: put the catch-all brand back in view
--
-- WHAT BROKE
-- reconcile-catalog.sql ended with `update brands set active = false where slug =
-- 'others'`, on the reasoning that the bucket should never render as a brand. Ten
-- genuinely un-branded products (bundles, kits, a makeup bag, a satin set) still
-- point at it.
--
-- RLS policy `public_read_active` is `using (active)`, so an inactive brand is
-- invisible. PostgREST then returns `brand: null` for those ten products, and the
-- app's schemas required a brand object. One null failed the parse for a whole
-- result set:
--
--   * /admin/products crashed outright — React #441, an error in the Server
--     Components render.
--   * /c/makeup-tools rendered ZERO of its 15 products.
--   * The ten product pages returned 404.
--
-- Deactivating bought nothing: the storefront already hides this bucket by slug
-- (isUnbrandedBrand in src/features/catalog/house-brand.ts), which is why no
-- customer ever saw the word "Others" even while the brand was active.
--
-- THE FIX, both halves
-- 1. This file — put it back, so the data is consistent again.
-- 2. Already shipped in code — every brand/category embed is now nullable with a
--    fallback, so an invisible relation can never empty a page again. That is the
--    durable half; this file is the immediate one.
--
-- reconcile-catalog.mjs now refuses to deactivate the bucket while any product
-- still references it, so regenerating that migration will not undo this.
--
-- Idempotent.

begin;

update public.brands
   set active = true,
       updated_at = now()
 where slug = 'others'
   and not active;

commit;

-- Confirm: expect one row, active = true.
-- select slug, name_en, active from public.brands where slug = 'others';
--
-- Confirm no product is left pointing at an invisible brand:
-- select count(*) from public.products p
--   left join public.brands b on b.id = p.brand_id
--  where b.id is null or not b.active;

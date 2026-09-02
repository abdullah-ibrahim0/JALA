-- JALA — homepage curation (categories + brands)
--
-- Adds categories.show_on_homepage so the owner controls which departments get a tile
-- in the homepage "Shop by category" grid, from Admin → Categories.
--
-- Before the 3,500-product import the grid rendered every category with stock, which
-- afterwards meant 24 tiles. It now renders departments only; sub-categories (For Her,
-- For Him, Face/Eye/Lip Makeup, …) live in the header mega-menu and on each department
-- page instead.
--
-- The storefront works with or without this migration: until the column exists every
-- stocked department shows, which is exactly what the values below set. Applying it
-- simply hands the owner the switch.
--
-- Idempotent — safe to run more than once.

begin;

alter table public.categories
  add column if not exists show_on_homepage boolean not null default false;

comment on column public.categories.show_on_homepage is
  'Homepage "Shop by category" tile. Departments only; children live in the header menu.';

-- The five departments, per the owner's pick (2026-09-02).
update public.categories
   set show_on_homepage = true
 where parent_id is null
   and slug in ('skincare', 'makeup', 'hair', 'body', 'fragrance');

-- A child category never gets a tile, whatever it was set to.
update public.categories
   set show_on_homepage = false
 where parent_id is not null
   and show_on_homepage;

-- The homepage brand strip leads with brands.featured and fills the rest by product
-- count. The demo seed pre-flagged 9 K-beauty brands as featured, including one with
-- 2 products — those were never a curation, and they push SHEGLAM, Charlotte Tilbury
-- and L'Oréal (the deepest ranges in the store) out of the lead.
--
-- Clearing them makes `featured` mean what Admin → Brands says it means: nothing is
-- featured until the owner ticks it, and until then the strip ranks by what the store
-- actually carries. Re-tick any of these in Admin → Brands to pin them back.
--
-- Comment this block out if you want to keep the seeded picks.
update public.brands
   set featured = false
 where featured;

commit;

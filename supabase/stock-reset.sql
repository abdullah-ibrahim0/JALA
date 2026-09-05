-- JALA — put every sold-out variant back in stock at 20
--
-- Owner request (2026-09-03): nothing on the storefront should read "Out of stock".
-- Scope confirmed as ALL variants sitting at 0, including those on products that are
-- currently sold out at the supplier.
--
-- Only `stock_qty` is written. Prices, active flags, variant labels and product rows
-- are untouched, so anything hidden in the admin stays hidden.
--
-- 20 matches the seed's default and the cart's per-line maximum (MAX_QTY_PER_LINE in
-- src/features/cart/store.ts), so a shopper can never add more than the stock says.
--
-- Idempotent: a second run finds nothing at 0 and changes nothing.

begin;

-- What is about to change, for the record.
do $$
declare
  v_variants integer;
  v_products integer;
begin
  select count(*), count(distinct product_id)
    into v_variants, v_products
    from public.product_variants
   where stock_qty = 0;
  raise notice 'restocking % variants across % products', v_variants, v_products;
end $$;

update public.product_variants
   set stock_qty = 20,
       updated_at = now()
 where stock_qty = 0;

commit;

-- Confirm: this should return 0.
-- select count(*) from public.product_variants where stock_qty = 0;

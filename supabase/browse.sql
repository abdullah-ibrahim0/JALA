-- ============================================================================
-- browse_catalog — filtered, sorted, paginated storefront listing in one call.
-- SECURITY INVOKER on purpose: anon runs it under the public-read RLS policies.
-- Applied by scripts/seed-catalog.mjs (safe to re-run: create or replace).
-- Category filter accepts parent OR child slugs (tree is two levels).
-- Price filter/sort use the cheapest ACTIVE variant, matching the card price.
-- ============================================================================
create or replace function public.browse_catalog(
  p_category_slugs text[] default null,
  p_brand_slugs text[] default null,
  p_concerns text[] default null,
  p_min_price integer default null,
  p_max_price integer default null,
  p_in_stock boolean default false,
  p_sort text default 'new',
  p_limit integer default 24,
  p_offset integer default 0
)
returns table (product jsonb, total_count bigint)
language sql stable
set search_path = ''
as $$
  with cats as (
    select c.id
    from public.categories c
    left join public.categories parent on parent.id = c.parent_id
    where p_category_slugs is null
       or c.slug = any (p_category_slugs)
       or parent.slug = any (p_category_slugs)
  ),
  base as (
    select
      p.*,
      (select min(v.price_egp)
         from public.product_variants v
        where v.product_id = p.id and v.active) as min_price
    from public.products p
    where p.active
      and p.category_id in (select id from cats)
      and (p_brand_slugs is null
           or p.brand_id in (select b.id from public.brands b where b.slug = any (p_brand_slugs)))
      and (p_concerns is null or p.skin_concerns && p_concerns)
      and (not coalesce(p_in_stock, false) or exists (
            select 1 from public.product_variants v
            where v.product_id = p.id and v.active and v.stock_qty > 0))
  ),
  filtered as (
    select * from base
    where (p_min_price is null or min_price >= p_min_price)
      and (p_max_price is null or min_price <= p_max_price)
  )
  select
    jsonb_build_object(
      'id', f.id,
      'slug', f.slug,
      'brand_id', f.brand_id,
      'category_id', f.category_id,
      'name_en', f.name_en,
      'name_ar', f.name_ar,
      'short_desc_en', f.short_desc_en,
      'short_desc_ar', f.short_desc_ar,
      'skin_concerns', to_jsonb(f.skin_concerns),
      'best_seller', f.best_seller,
      'featured', f.featured,
      'created_at', f.created_at,
      'brand', (select jsonb_build_object('id', b.id, 'slug', b.slug, 'name_en', b.name_en, 'name_ar', b.name_ar)
                  from public.brands b where b.id = f.brand_id),
      'variants', (select coalesce(jsonb_agg(jsonb_build_object(
                      'id', v.id, 'label_en', v.label_en, 'label_ar', v.label_ar,
                      'shade_hex', v.shade_hex, 'price_egp', v.price_egp,
                      'compare_at_price_egp', v.compare_at_price_egp,
                      'stock_qty', v.stock_qty, 'is_default', v.is_default)
                      order by v.sort_order), '[]'::jsonb)
                     from public.product_variants v
                    where v.product_id = f.id and v.active),
      'images', (select coalesce(jsonb_agg(jsonb_build_object(
                    'path', i.path, 'variant_id', i.variant_id,
                    'alt_en', i.alt_en, 'alt_ar', i.alt_ar)
                    order by i.sort_order), '[]'::jsonb)
                   from public.product_images i
                  where i.product_id = f.id)
    ),
    count(*) over ()
  from filtered f
  order by
    case when p_sort = 'price_asc'  then f.min_price end asc  nulls last,
    case when p_sort = 'price_desc' then f.min_price end desc nulls last,
    case when p_sort = 'bestseller' and f.best_seller then 0
         when p_sort = 'bestseller' then 1 end asc,
    f.created_at desc
  limit least(greatest(coalesce(p_limit, 24), 1), 60)
  offset greatest(coalesce(p_offset, 0), 0)
$$;

grant execute on function public.browse_catalog(text[], text[], text[], integer, integer, boolean, text, integer, integer)
  to anon, authenticated;

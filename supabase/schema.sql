-- ============================================================================
-- JALA — complete database schema (BRIEF §6)
-- Paste this whole file into the Supabase SQL editor and run it ONCE (safe to
-- re-run: everything is idempotent). Then run supabase/seed.sql.
--
-- Security model: RLS everywhere. The browser holds only the publishable key;
-- guest order creation, order lookup and proof submission go through
-- SECURITY DEFINER RPCs — there is NO open policy on orders.
-- ============================================================================

create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
do $$ begin
  create type public.user_role as enum ('customer', 'staff', 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.payment_method as enum ('cod', 'instapay');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.payment_status as enum ('unpaid', 'proof_submitted', 'verified', 'rejected');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.fulfillment_status as enum ('new', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled', 'returned');
exception when duplicate_object then null; end $$;

-- Promotion types: percent/fixed only. Bundles are sold as real products with their
-- own SKU (docs/DECISIONS.md) — no stub enum values for unimplemented behavior.
do $$ begin
  create type public.promotion_type as enum ('percent', 'fixed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.promotion_scope as enum ('all', 'product', 'brand', 'category');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.consultation_status as enum ('new', 'contacted', 'closed');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- Helper functions
-- ---------------------------------------------------------------------------

-- Arabic normalization (BRIEF §6.2) — the ONE function used by both the generated
-- search columns and the search RPC, so they can never drift apart.
-- Maps: أ إ آ ٱ → ا · ى → ي · ة → ه · ؤ → و · ئ → ي, strips tashkeel + tatweel.
create or replace function public.normalize_search(input text)
returns text
language sql immutable parallel safe
set search_path = ''
as $$
  select regexp_replace(
    translate(lower(coalesce(input, '')), 'أإآٱىةؤئ', 'اااايهوي'),
    '[ًٌٍَُِّْـٰ]', '', 'g'
  )
$$;

-- array_to_string is only STABLE; this immutable wrapper (safe for text[]) lets the
-- products.fts generated column include search_aliases.
create or replace function public.join_text_array(arr text[])
returns text
language sql immutable parallel safe
set search_path = ''
as $$ select coalesce(array_to_string(arr, ' '), '') $$;

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists public.brands (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name_en text not null,
  name_ar text,
  logo_path text,
  logo_source_url text,
  logo_retrieved_at timestamptz,
  country text,
  featured boolean not null default false,
  verified boolean not null default true, -- false = name unconfirmed by owner (DECISIONS D-006)
  active boolean not null default true,
  sort_order integer not null default 0,
  search_aliases text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  parent_id uuid references public.categories (id) on delete set null,
  name_en text not null,
  name_ar text,
  image_path text,
  active boolean not null default true,
  -- Homepage "Shop by category" grid. Departments only; children live in the header
  -- mega-menu. When no row is flagged the storefront shows every stocked department.
  show_on_homepage boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  brand_id uuid not null references public.brands (id),
  category_id uuid not null references public.categories (id),
  name_en text not null,
  name_ar text, -- only when a real Arabic name exists; NEVER a transliteration (BRIEF §13.10)
  short_desc_en text,
  short_desc_ar text,
  long_desc_en text,
  long_desc_ar text,
  how_to_use_en text,
  how_to_use_ar text,
  ingredients_en text,
  ingredients_ar text,
  skin_concerns text[] not null default '{}', -- acne | pigmentation | dryness | aging | sensitivity | oiliness
  search_aliases text[] not null default '{}',
  featured boolean not null default false,
  best_seller boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  fts tsvector generated always as (
    to_tsvector('simple',
      public.normalize_search(name_en) || ' ' ||
      public.normalize_search(coalesce(name_ar, '')) || ' ' ||
      public.normalize_search(public.join_text_array(search_aliases))
    )
  ) stored
);

create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  label_en text not null, -- '50 ml', 'Rose Souffle', '21N Ivory'
  label_ar text,
  shade_hex text check (shade_hex is null or shade_hex ~ '^#[0-9A-Fa-f]{6}$'),
  price_egp integer not null check (price_egp >= 0),
  compare_at_price_egp integer check (compare_at_price_egp > 0),
  stock_qty integer not null default 0 check (stock_qty >= 0),
  is_default boolean not null default false,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Exactly one default variant per product.
create unique index if not exists product_variants_one_default
  on public.product_variants (product_id) where is_default;

create table if not exists public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  variant_id uuid references public.product_variants (id) on delete set null,
  path text not null, -- product-images bucket
  alt_en text,
  alt_ar text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.promotions (
  id uuid primary key default gen_random_uuid(),
  name text not null, -- internal admin label
  type public.promotion_type not null,
  value integer not null check (value > 0),
  scope public.promotion_scope not null,
  target_id uuid, -- product/brand/category id when scope != 'all'
  badge_en text,
  badge_ar text,
  starts_at timestamptz,
  ends_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint promotions_percent_range check (type <> 'percent' or value between 1 and 100),
  constraint promotions_target_presence check (scope = 'all' or target_id is not null)
);

create table if not exists public.shipping_zones (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name_en text not null,
  name_ar text not null, -- all 27 governorates ship with real Arabic names
  fee_egp integer not null check (fee_egp >= 0),
  cod_fee_egp integer not null default 0 check (cod_fee_egp >= 0),
  eta_days_min integer not null default 2,
  eta_days_max integer not null default 5,
  active boolean not null default true,
  sort_order integer not null default 0,
  updated_at timestamptz not null default now()
);

-- Single-row settings the owner edits in the admin (BRIEF §6.1).
create table if not exists public.settings (
  id boolean primary key default true check (id),
  store_name_en text not null default 'JALA',
  store_name_ar text not null default 'جالا',
  whatsapp_number text,
  consultation_phone text,
  instapay_handle text,
  wallet_numbers text[] not null default '{}',
  free_shipping_threshold_egp integer,
  cod_fee_egp integer not null default 0,
  announcement_en text,
  announcement_ar text,
  hero_media jsonb not null default '{}'::jsonb,
  homepage_sections jsonb not null default '[]'::jsonb, -- [{key, enabled, sort_order}]
  updated_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  phone text,
  role public.user_role not null default 'customer',
  default_governorate_id uuid references public.shipping_zones (id),
  default_area text,
  default_address text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create sequence if not exists public.order_number_seq start 1001;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique default ('JLA-' || nextval('public.order_number_seq')),
  access_token uuid not null unique default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  customer_name text not null,
  phone text not null,
  is_whatsapp boolean not null default false,
  governorate_id uuid not null references public.shipping_zones (id),
  area text,
  address text not null,
  note text,
  payment_method public.payment_method not null,
  payment_status public.payment_status not null default 'unpaid',
  fulfillment_status public.fulfillment_status not null default 'new',
  subtotal_egp integer not null check (subtotal_egp >= 0),
  discount_egp integer not null default 0 check (discount_egp >= 0),
  shipping_fee_egp integer not null check (shipping_fee_egp >= 0),
  cod_fee_egp integer not null default 0 check (cod_fee_egp >= 0),
  total_egp integer not null check (total_egp >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Order items SNAPSHOT names and prices at purchase time (BRIEF §6.1).
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  variant_id uuid references public.product_variants (id) on delete set null,
  product_slug text,
  product_name_en text not null,
  product_name_ar text,
  brand_name text,
  variant_label_en text not null,
  variant_label_ar text,
  image_path text,
  unit_price_egp integer not null check (unit_price_egp >= 0),
  quantity integer not null check (quantity > 0),
  line_total_egp integer not null check (line_total_egp >= 0)
);

create table if not exists public.payment_proofs (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  storage_path text not null, -- payment-proofs bucket (private)
  sender_reference text,
  submitted_at timestamptz not null default now(),
  reviewed_by uuid references auth.users (id),
  reviewed_at timestamptz,
  review_note text
);

-- Immutable audit trail (BRIEF §7.4): who moved which status, when.
create table if not exists public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  actor uuid, -- auth.uid() of the staff member; null for system/guest actions
  event text not null,
  from_status text,
  to_status text,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.consultation_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null,
  concern text not null,
  preferred_contact text not null default 'whatsapp' check (preferred_contact in ('whatsapp', 'call')),
  status public.consultation_status not null default 'new',
  handled_by uuid references auth.users (id),
  handled_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.saved_items (
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

-- Server cart for logged-in sync (merge logic is client-side and tested; BRIEF §7.1).
create table if not exists public.carts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  items jsonb not null default '[]'::jsonb, -- [{variantId, qty}]
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Role helpers (defined after tables — SQL function bodies are validated at
-- creation). SECURITY DEFINER so RLS policies can consult profiles without
-- recursing into profiles' own policies.
-- ---------------------------------------------------------------------------
create or replace function public.current_role_is(required public.user_role[])
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = any (required)
  )
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$ select public.current_role_is(array['admin']::public.user_role[]) $$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = ''
as $$ select public.current_role_is(array['staff', 'admin']::public.user_role[]) $$;

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
create index if not exists products_fts_idx on public.products using gin (fts);
create index if not exists products_brand_idx on public.products (brand_id) where active;
create index if not exists products_category_idx on public.products (category_id) where active;
create index if not exists products_concerns_idx on public.products using gin (skin_concerns);
create index if not exists products_name_trgm_idx
  on public.products using gin ((public.normalize_search(name_en)) extensions.gin_trgm_ops);
create index if not exists brands_name_trgm_idx
  on public.brands using gin ((public.normalize_search(name_en)) extensions.gin_trgm_ops);
create index if not exists variants_product_idx on public.product_variants (product_id) where active;
create index if not exists images_product_idx on public.product_images (product_id);
create index if not exists orders_phone_idx on public.orders (phone);
create index if not exists orders_status_idx on public.orders (fulfillment_status, payment_status);
create index if not exists orders_created_idx on public.orders (created_at desc);
create index if not exists order_items_order_idx on public.order_items (order_id);
create index if not exists proofs_order_idx on public.payment_proofs (order_id);
create index if not exists events_order_idx on public.order_events (order_id, created_at);
create index if not exists promotions_window_idx on public.promotions (active, starts_at, ends_at);

-- ---------------------------------------------------------------------------
-- Triggers: updated_at
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['brands','categories','products','product_variants','promotions','shipping_zones','settings','profiles','orders','carts']
  loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Trigger: profile auto-creation on signup
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, phone)
  values (new.id, new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'phone')
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Trigger: profiles.role is admin-only (the classic self-promotion hole, BRIEF §6.3)
-- ---------------------------------------------------------------------------
create or replace function public.prevent_role_escalation()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.role is distinct from old.role and not public.is_admin() then
    raise exception 'role changes require admin';
  end if;
  return new;
end $$;

drop trigger if exists guard_profile_role on public.profiles;
create trigger guard_profile_role
  before update on public.profiles
  for each row execute function public.prevent_role_escalation();

-- ---------------------------------------------------------------------------
-- Trigger: order status state machine, enforced in the database
-- (mirror of src/shared/lib/order-status.ts — keep them in sync)
-- ---------------------------------------------------------------------------
create or replace function public.validate_order_transition()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.payment_status is distinct from old.payment_status then
    if not (
      (old.payment_status = 'unpaid' and new.payment_status = 'proof_submitted') or
      (old.payment_status = 'proof_submitted' and new.payment_status in ('verified', 'rejected')) or
      (old.payment_status = 'rejected' and new.payment_status = 'proof_submitted')
    ) then
      raise exception 'illegal payment transition % -> %', old.payment_status, new.payment_status;
    end if;
  end if;

  if new.fulfillment_status is distinct from old.fulfillment_status then
    if not (
      (old.fulfillment_status = 'new' and new.fulfillment_status in ('confirmed', 'cancelled')) or
      (old.fulfillment_status = 'confirmed' and new.fulfillment_status in ('packed', 'cancelled')) or
      (old.fulfillment_status = 'packed' and new.fulfillment_status in ('shipped', 'cancelled')) or
      (old.fulfillment_status = 'shipped' and new.fulfillment_status = 'delivered') or
      (old.fulfillment_status = 'delivered' and new.fulfillment_status = 'returned')
    ) then
      raise exception 'illegal fulfillment transition % -> %', old.fulfillment_status, new.fulfillment_status;
    end if;
    -- Nothing ships on InstaPay before verification (BRIEF §7.4). COD is exempt.
    if new.fulfillment_status = 'confirmed'
       and new.payment_method = 'instapay'
       and new.payment_status <> 'verified' then
      raise exception 'instapay orders require verified payment before confirmation';
    end if;
  end if;

  return new;
end $$;

drop trigger if exists guard_order_transitions on public.orders;
create trigger guard_order_transitions
  before update on public.orders
  for each row execute function public.validate_order_transition();

-- Audit every status change + restock on cancellation/return.
create or replace function public.log_order_changes()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.payment_status is distinct from old.payment_status then
    insert into public.order_events (order_id, actor, event, from_status, to_status)
    values (new.id, auth.uid(), 'payment_status', old.payment_status::text, new.payment_status::text);
  end if;
  if new.fulfillment_status is distinct from old.fulfillment_status then
    insert into public.order_events (order_id, actor, event, from_status, to_status)
    values (new.id, auth.uid(), 'fulfillment_status', old.fulfillment_status::text, new.fulfillment_status::text);
    if new.fulfillment_status in ('cancelled', 'returned') then
      update public.product_variants v
      set stock_qty = v.stock_qty + oi.quantity
      from public.order_items oi
      where oi.order_id = new.id and oi.variant_id = v.id;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists audit_order_changes on public.orders;
create trigger audit_order_changes
  after update on public.orders
  for each row execute function public.log_order_changes();

-- ---------------------------------------------------------------------------
-- RPC: server-side price computation (shared by create_order and the storefront)
-- Mirrors src/shared/lib/pricing.ts: best single promotion wins, no stacking.
-- ---------------------------------------------------------------------------
create or replace function public.effective_unit_price(p_variant_id uuid)
returns integer
language sql stable
set search_path = ''
as $$
  with v as (
    select pv.price_egp, p.id as product_id, p.brand_id, p.category_id
    from public.product_variants pv
    join public.products p on p.id = pv.product_id
    where pv.id = p_variant_id and pv.active and p.active
  ),
  best as (
    select min(
      greatest(0, case pr.type
        when 'percent' then round(v.price_egp * (1 - pr.value / 100.0))
        when 'fixed' then v.price_egp - pr.value
      end)
    )::integer as discounted
    from v
    join public.promotions pr on pr.active
      and (pr.starts_at is null or pr.starts_at <= now())
      and (pr.ends_at is null or pr.ends_at >= now())
      and (
        pr.scope = 'all'
        or (pr.scope = 'product' and pr.target_id = v.product_id)
        or (pr.scope = 'brand' and pr.target_id = v.brand_id)
        or (pr.scope = 'category' and pr.target_id = v.category_id)
      )
  )
  select coalesce(least((select discounted from best), (select price_egp from v)), (select price_egp from v))
$$;

-- ---------------------------------------------------------------------------
-- RPC: guest order creation. SECURITY DEFINER — the ONLY way to create an order.
-- The client sends variant ids + quantities; every price and total is computed
-- HERE (BRIEF §14.3: a tampered client total is simply never read).
-- ---------------------------------------------------------------------------
create or replace function public.create_order(payload jsonb)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_name text := trim(payload ->> 'customer_name');
  v_phone text := payload ->> 'phone';
  v_is_whatsapp boolean := coalesce((payload ->> 'is_whatsapp')::boolean, false);
  v_governorate uuid := (payload ->> 'governorate_id')::uuid;
  v_area text := payload ->> 'area';
  v_address text := trim(payload ->> 'address');
  v_note text := payload ->> 'note';
  v_method public.payment_method := (payload ->> 'payment_method')::public.payment_method;
  v_items jsonb := payload -> 'items';
  v_zone public.shipping_zones%rowtype;
  v_settings public.settings%rowtype;
  v_subtotal integer := 0;
  v_base_subtotal integer := 0;
  v_shipping integer;
  v_cod_fee integer := 0;
  v_order public.orders%rowtype;
  item jsonb;
  v_variant public.product_variants%rowtype;
  v_product public.products%rowtype;
  v_brand_name text;
  v_unit integer;
  v_qty integer;
  v_image text;
begin
  -- Validation with named errors (surfaced to the user via the API layer).
  if v_name is null or length(v_name) < 2 then
    raise exception 'invalid_name';
  end if;
  if v_phone is null or v_phone !~ '^01[0125][0-9]{8}$' then
    raise exception 'invalid_phone';
  end if;
  if v_address is null or length(v_address) < 5 then
    raise exception 'invalid_address';
  end if;
  if v_items is null or jsonb_array_length(v_items) = 0 then
    raise exception 'empty_cart';
  end if;

  select * into v_zone from public.shipping_zones where id = v_governorate and active;
  if not found then
    raise exception 'invalid_governorate';
  end if;

  select * into v_settings from public.settings where id;

  insert into public.orders (
    user_id, customer_name, phone, is_whatsapp, governorate_id, area, address, note,
    payment_method, subtotal_egp, shipping_fee_egp, cod_fee_egp, total_egp
  ) values (
    auth.uid(), v_name, v_phone, v_is_whatsapp, v_governorate, v_area, v_address, v_note,
    v_method, 0, 0, 0, 0
  ) returning * into v_order;

  for item in select * from jsonb_array_elements(v_items) loop
    v_qty := coalesce((item ->> 'quantity')::integer, 0);
    if v_qty < 1 or v_qty > 20 then
      raise exception 'invalid_quantity';
    end if;

    select * into v_variant from public.product_variants
    where id = (item ->> 'variant_id')::uuid and active
    for update;
    if not found then
      raise exception 'variant_unavailable';
    end if;

    select * into v_product from public.products where id = v_variant.product_id and active;
    if not found then
      raise exception 'variant_unavailable';
    end if;

    if v_variant.stock_qty < v_qty then
      raise exception 'insufficient_stock:%', v_product.slug;
    end if;

    update public.product_variants
    set stock_qty = stock_qty - v_qty
    where id = v_variant.id;

    v_unit := public.effective_unit_price(v_variant.id);
    v_subtotal := v_subtotal + v_unit * v_qty;
    v_base_subtotal := v_base_subtotal + v_variant.price_egp * v_qty;

    select b.name_en into v_brand_name from public.brands b where b.id = v_product.brand_id;
    select pi.path into v_image from public.product_images pi
    where pi.product_id = v_product.id
      and (pi.variant_id = v_variant.id or pi.variant_id is null)
    order by (pi.variant_id = v_variant.id) desc, pi.sort_order
    limit 1;

    insert into public.order_items (
      order_id, variant_id, product_slug, product_name_en, product_name_ar, brand_name,
      variant_label_en, variant_label_ar, image_path, unit_price_egp, quantity, line_total_egp
    ) values (
      v_order.id, v_variant.id, v_product.slug, v_product.name_en, v_product.name_ar, v_brand_name,
      v_variant.label_en, v_variant.label_ar, v_image, v_unit, v_qty, v_unit * v_qty
    );
  end loop;

  v_shipping := case
    when v_settings.free_shipping_threshold_egp is not null
     and v_subtotal >= v_settings.free_shipping_threshold_egp then 0
    else v_zone.fee_egp
  end;

  if v_method = 'cod' then
    v_cod_fee := greatest(v_zone.cod_fee_egp, coalesce(v_settings.cod_fee_egp, 0));
  end if;

  update public.orders set
    subtotal_egp = v_subtotal,
    discount_egp = greatest(0, v_base_subtotal - v_subtotal),
    shipping_fee_egp = v_shipping,
    cod_fee_egp = v_cod_fee,
    total_egp = v_subtotal + v_shipping + v_cod_fee,
    updated_at = now()
  where id = v_order.id
  returning * into v_order;

  insert into public.order_events (order_id, actor, event, to_status, note)
  values (v_order.id, auth.uid(), 'created', 'new', v_order.order_number);

  return jsonb_build_object(
    'order_id', v_order.id,
    'order_number', v_order.order_number,
    'access_token', v_order.access_token,
    'subtotal_egp', v_order.subtotal_egp,
    'shipping_fee_egp', v_order.shipping_fee_egp,
    'cod_fee_egp', v_order.cod_fee_egp,
    'total_egp', v_order.total_egp
  );
end $$;

-- ---------------------------------------------------------------------------
-- RPC: guest order lookup, keyed on the unguessable access token (BRIEF §6.3).
-- ---------------------------------------------------------------------------
create or replace function public.get_order_by_token(p_token uuid)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'order_number', o.order_number,
    'created_at', o.created_at,
    'customer_name', o.customer_name,
    'phone', o.phone,
    'governorate_en', z.name_en,
    'governorate_ar', z.name_ar,
    'area', o.area,
    'address', o.address,
    'payment_method', o.payment_method,
    'payment_status', o.payment_status,
    'fulfillment_status', o.fulfillment_status,
    'subtotal_egp', o.subtotal_egp,
    'discount_egp', o.discount_egp,
    'shipping_fee_egp', o.shipping_fee_egp,
    'cod_fee_egp', o.cod_fee_egp,
    'total_egp', o.total_egp,
    'has_proof', exists (select 1 from public.payment_proofs pp where pp.order_id = o.id),
    'items', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'product_name_en', oi.product_name_en,
        'product_name_ar', oi.product_name_ar,
        'brand_name', oi.brand_name,
        'variant_label_en', oi.variant_label_en,
        'variant_label_ar', oi.variant_label_ar,
        'image_path', oi.image_path,
        'unit_price_egp', oi.unit_price_egp,
        'quantity', oi.quantity,
        'line_total_egp', oi.line_total_egp
      ) order by oi.product_name_en), '[]'::jsonb)
      from public.order_items oi where oi.order_id = o.id
    )
  )
  from public.orders o
  join public.shipping_zones z on z.id = o.governorate_id
  where o.access_token = p_token
$$;

-- ---------------------------------------------------------------------------
-- RPC: payment proof submission (also token-keyed; supports late upload).
-- ---------------------------------------------------------------------------
create or replace function public.submit_payment_proof(
  p_token uuid,
  p_storage_path text,
  p_sender_reference text default null
)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
begin
  select * into v_order from public.orders where access_token = p_token;
  if not found then
    raise exception 'order_not_found';
  end if;
  if v_order.payment_method <> 'instapay' then
    raise exception 'not_instapay_order';
  end if;
  if v_order.payment_status not in ('unpaid', 'rejected') then
    raise exception 'proof_already_processed';
  end if;
  -- The client must have uploaded under this order's token prefix.
  if position(p_token::text || '/' in p_storage_path) <> 1 then
    raise exception 'invalid_storage_path';
  end if;

  insert into public.payment_proofs (order_id, storage_path, sender_reference)
  values (v_order.id, p_storage_path, p_sender_reference);

  update public.orders set payment_status = 'proof_submitted' where id = v_order.id;

  return jsonb_build_object('status', 'proof_submitted');
end $$;

-- ---------------------------------------------------------------------------
-- RPC: bilingual, typo-tolerant catalog search (BRIEF §6.2, §8.6)
-- ---------------------------------------------------------------------------
create or replace function public.search_catalog(p_query text)
returns jsonb
language sql stable
set search_path = ''
as $$
  with q as (
    select public.normalize_search(p_query) as text
  ),
  matched_brands as (
    select b.id, b.slug, b.name_en, b.name_ar, b.logo_path,
      greatest(
        case when b.fts_doc @@ plainto_tsquery('simple', (select text from q)) then 1.0 else 0 end,
        extensions.similarity(public.normalize_search(b.name_en), (select text from q)),
        (select max(extensions.similarity(public.normalize_search(a), (select text from q)))
         from unnest(b.search_aliases) a)
      ) as score
    from (
      select *, to_tsvector('simple',
        public.normalize_search(name_en) || ' ' ||
        public.normalize_search(coalesce(name_ar, '')) || ' ' ||
        public.normalize_search(array_to_string(search_aliases, ' '))
      ) as fts_doc
      from public.brands where active
    ) b
  ),
  matched_products as (
    select p.id, p.slug, p.name_en, p.name_ar, b.name_en as brand_name,
      (select min(public.effective_unit_price(pv.id))
       from public.product_variants pv where pv.product_id = p.id and pv.active) as price_from,
      (select pi.path from public.product_images pi
       where pi.product_id = p.id order by pi.sort_order limit 1) as image_path,
      greatest(
        case when p.fts @@ plainto_tsquery('simple', (select text from q)) then 1.0 else 0 end,
        extensions.similarity(public.normalize_search(p.name_en), (select text from q)),
        coalesce((select max(extensions.similarity(public.normalize_search(a), (select text from q)))
         from unnest(p.search_aliases) a), 0)
      ) as score
    from public.products p
    join public.brands b on b.id = p.brand_id
    where p.active
  ),
  matched_categories as (
    select c.id, c.slug, c.name_en, c.name_ar,
      extensions.similarity(public.normalize_search(c.name_en || ' ' || coalesce(c.name_ar, '')), (select text from q)) as score
    from public.categories c where c.active
  )
  select jsonb_build_object(
    'brands', (
      select coalesce(jsonb_agg(to_jsonb(t) - 'score' order by t.score desc), '[]'::jsonb)
      from (select * from matched_brands where score > 0.25 limit 4) t
    ),
    'products', (
      select coalesce(jsonb_agg(to_jsonb(t) - 'score' order by t.score desc), '[]'::jsonb)
      from (select * from matched_products where score > 0.22 limit 8) t
    ),
    'categories', (
      select coalesce(jsonb_agg(to_jsonb(t) - 'score' order by t.score desc), '[]'::jsonb)
      from (select * from matched_categories where score > 0.3 limit 3) t
    )
  )
$$;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.brands enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.product_images enable row level security;
alter table public.promotions enable row level security;
alter table public.shipping_zones enable row level security;
alter table public.settings enable row level security;
alter table public.profiles enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payment_proofs enable row level security;
alter table public.order_events enable row level security;
alter table public.consultation_requests enable row level security;
alter table public.saved_items enable row level security;
alter table public.carts enable row level security;

-- Catalog: public read on ACTIVE rows only; staff full access.
do $$
declare t text;
begin
  foreach t in array array['brands','categories','products','product_variants','promotions','shipping_zones'] loop
    execute format('drop policy if exists public_read_active on public.%I', t);
    execute format('create policy public_read_active on public.%I for select to anon, authenticated using (active)', t);
    execute format('drop policy if exists staff_all on public.%I', t);
    execute format('create policy staff_all on public.%I for all to authenticated using (public.is_staff()) with check (public.is_staff())', t);
  end loop;
end $$;

drop policy if exists public_read on public.product_images;
create policy public_read on public.product_images for select to anon, authenticated using (true);
drop policy if exists staff_all on public.product_images;
create policy staff_all on public.product_images for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

drop policy if exists public_read on public.settings;
create policy public_read on public.settings for select to anon, authenticated using (true);
drop policy if exists admin_write on public.settings;
create policy admin_write on public.settings for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Profiles: self read/update (role guarded by trigger), admin everything.
drop policy if exists self_read on public.profiles;
create policy self_read on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.is_staff());
drop policy if exists self_update on public.profiles;
create policy self_update on public.profiles for update to authenticated
  using (id = (select auth.uid()) or public.is_admin())
  with check (id = (select auth.uid()) or public.is_admin());

-- Orders: NO anon policies at all — guests go through the SECURITY DEFINER RPCs.
drop policy if exists own_orders on public.orders;
create policy own_orders on public.orders for select to authenticated
  using (user_id = (select auth.uid()) or public.is_staff());
drop policy if exists staff_update_orders on public.orders;
create policy staff_update_orders on public.orders for update to authenticated
  using (public.is_staff()) with check (public.is_staff());

drop policy if exists own_order_items on public.order_items;
create policy own_order_items on public.order_items for select to authenticated
  using (
    public.is_staff() or exists (
      select 1 from public.orders o
      where o.id = order_id and o.user_id = (select auth.uid())
    )
  );

-- Payment proofs: staff-only reads; guests insert via RPC only.
drop policy if exists staff_read_proofs on public.payment_proofs;
create policy staff_read_proofs on public.payment_proofs for select to authenticated
  using (public.is_staff());
drop policy if exists staff_review_proofs on public.payment_proofs;
create policy staff_review_proofs on public.payment_proofs for update to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- Audit trail: staff read; rows are written by triggers (definer) — no insert policy.
drop policy if exists staff_read_events on public.order_events;
create policy staff_read_events on public.order_events for select to authenticated
  using (public.is_staff());

-- Consultations: anyone can ask; staff manage.
drop policy if exists anyone_insert on public.consultation_requests;
create policy anyone_insert on public.consultation_requests for insert to anon, authenticated
  with check (true);
drop policy if exists staff_manage on public.consultation_requests;
create policy staff_manage on public.consultation_requests for select to authenticated
  using (public.is_staff());
drop policy if exists staff_update on public.consultation_requests;
create policy staff_update on public.consultation_requests for update to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- Saved items & carts: strictly own rows.
drop policy if exists own_saved on public.saved_items;
create policy own_saved on public.saved_items for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists own_cart on public.carts;
create policy own_cart on public.carts for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Function grants: RPCs are the guest surface; lock everything else down.
-- ---------------------------------------------------------------------------
revoke execute on function public.create_order(jsonb) from public;
grant execute on function public.create_order(jsonb) to anon, authenticated;
revoke execute on function public.get_order_by_token(uuid) from public;
grant execute on function public.get_order_by_token(uuid) to anon, authenticated;
revoke execute on function public.submit_payment_proof(uuid, text, text) from public;
grant execute on function public.submit_payment_proof(uuid, text, text) to anon, authenticated;
revoke execute on function public.search_catalog(text) from public;
grant execute on function public.search_catalog(text) to anon, authenticated;
grant execute on function public.effective_unit_price(uuid) to anon, authenticated;
grant execute on function public.normalize_search(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Storage buckets + policies (BRIEF §6.4)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values
  ('product-images', 'product-images', true),
  ('brand-logos', 'brand-logos', true),
  ('site-media', 'site-media', true),
  ('payment-proofs', 'payment-proofs', false)
on conflict (id) do nothing;

-- Public buckets: world-readable, staff-writable.
drop policy if exists "public read public buckets" on storage.objects;
create policy "public read public buckets" on storage.objects for select
  to anon, authenticated
  using (bucket_id in ('product-images', 'brand-logos', 'site-media'));

drop policy if exists "staff write public buckets" on storage.objects;
create policy "staff write public buckets" on storage.objects for insert
  to authenticated
  with check (bucket_id in ('product-images', 'brand-logos', 'site-media') and public.is_staff());

drop policy if exists "staff update public buckets" on storage.objects;
create policy "staff update public buckets" on storage.objects for update
  to authenticated
  using (bucket_id in ('product-images', 'brand-logos', 'site-media') and public.is_staff());

drop policy if exists "staff delete public buckets" on storage.objects;
create policy "staff delete public buckets" on storage.objects for delete
  to authenticated
  using (bucket_id in ('product-images', 'brand-logos', 'site-media') and public.is_staff());

-- Payment proofs: customers (incl. guests) may UPLOAD under an order-token prefix;
-- only staff may read. Screenshot paths are recorded via submit_payment_proof, which
-- verifies the prefix matches the order's token.
drop policy if exists "guests upload payment proofs" on storage.objects;
create policy "guests upload payment proofs" on storage.objects for insert
  to anon, authenticated
  with check (bucket_id = 'payment-proofs');

drop policy if exists "staff read payment proofs" on storage.objects;
create policy "staff read payment proofs" on storage.objects for select
  to authenticated
  using (bucket_id = 'payment-proofs' and public.is_staff());

drop policy if exists "staff delete payment proofs" on storage.objects;
create policy "staff delete payment proofs" on storage.objects for delete
  to authenticated
  using (bucket_id = 'payment-proofs' and public.is_staff());

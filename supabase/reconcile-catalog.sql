-- JALA — reconcile the live catalog against scripts/data/jala-catalog.json
-- Generated 2026-09-02T16:39:24.307Z by scripts/reconcile-catalog.mjs --sql
--
-- Touches ONLY brand/category classification and the descriptions that the
-- import left saying "Others". Prices, stock, variants, images, active flags
-- and names are never written, so owner edits in the admin survive.
-- Idempotent: running it a second time changes nothing.

begin;

-- 1. 7 brands the catalog has and the database doesn't
insert into public.brands (slug, name_en, active, verified, sort_order)
values
  ('eucerin', 'Eucerin', true, false, 100),
  ('embryolisse', 'Embryolisse', true, false, 100),
  ('sheamoisture', 'SheaMoisture', true, false, 100),
  ('tatcha', 'Tatcha', true, false, 100),
  ('acure', 'ACURE', true, false, 100),
  ('bobbi-brown', 'Bobbi Brown', true, false, 100),
  ('ariana-grande', 'Ariana Grande', true, false, 100)
on conflict (slug) do nothing;

-- 3. re-point 8 products at their real brand
update public.products set
  brand_id = (select id from public.brands where slug = 'eucerin')
where slug in ('eucerin-roughness-relief-body-lotion-unscented-body-lotion');
update public.products set
  brand_id = (select id from public.brands where slug = 'embryolisse')
where slug in ('embryolisse-lait-creme-concentre-daily-face-and-body-cream');
update public.products set
  brand_id = (select id from public.brands where slug = 'sheamoisture')
where slug in ('manuka-shea-moisture', 'sheamoisture-jamaican-black-castor');
update public.products set
  brand_id = (select id from public.brands where slug = 'tatcha')
where slug in ('tatcha-the-silk-serum');
update public.products set
  brand_id = (select id from public.brands where slug = 'acure')
where slug in ('acure-brightening-facial-scrub');
update public.products set
  brand_id = (select id from public.brands where slug = 'bobbi-brown')
where slug in ('bobbi-brown-vitamin-enriched-face-base');
update public.products set
  brand_id = (select id from public.brands where slug = 'ariana-grande')
where slug in ('ariana-grande-ari-eau-de-parfum-spray');

-- 4. re-point 1 products at their real category
update public.products set
  category_id = (select id from public.categories where slug = 'face-makeup')
where slug in ('tirtir-mask-fit-red-cushion');

-- 5. rewrite 18 descriptions that still say "Others"
--    Guarded on the broken text, so hand-edited copy is never overwritten.
update public.products set
  short_desc_en = 'A quilted makeup bag with a bow — simple, practical, keeps your essentials in one place.',
  short_desc_ar = 'شنطة مكياج مبطّنة بفيونكة — بسيطة وعملية وتلمّ أساسياتك في مكان واحد.'
where slug = 'cute-bow-quilted-makeup-bag'
  and (short_desc_en like '%Others%' or short_desc_ar like '%Others%');
update public.products set
  short_desc_en = 'A curated bundle — the pieces are picked to work together (details per item inside).',
  short_desc_ar = 'باقة مختارة — القطع متكاملة مع بعضها (تفاصيل كل قطعة جوّه).'
where slug = 'glow-and-grip-bundle-1st-edition'
  and (short_desc_en like '%Others%' or short_desc_ar like '%Others%');
update public.products set
  short_desc_en = 'A pocket-size bundle — a full look in minis you can carry anywhere.',
  short_desc_ar = 'باقة بحجم الجيب — لوك كامل بأحجام ميني تنفع تتنقل معاكي في أي مكان.'
where slug = 'pocket-glow-mini-bundle'
  and (short_desc_en like '%Others%' or short_desc_ar like '%Others%');
update public.products set
  short_desc_en = 'A bundle of complementary K-beauty minis in one box.',
  short_desc_ar = 'باقة تجمع منتجات كيّه بيوتي متكاملة بأحجام ميني في علبة واحدة.'
where slug = 'k-beauty-glow-minis-bundle'
  and (short_desc_en like '%Others%' or short_desc_ar like '%Others%');
update public.products set
  short_desc_en = 'A curated bundle — the pieces are picked to work together (details per item inside).',
  short_desc_ar = 'باقة مختارة — القطع متكاملة مع بعضها (تفاصيل كل قطعة جوّه).'
where slug = 'glow-and-gripe-bundle-shimmer-edition'
  and (short_desc_en like '%Others%' or short_desc_ar like '%Others%');
update public.products set
  short_desc_en = 'A body moisturizer from Eucerin that keeps rough, dry skin soft without a greasy film.',
  short_desc_ar = 'مرطب جسم من Eucerin يسيب البشرة الخشنة ناعمة من غير ملمس دهني.'
where slug = 'eucerin-roughness-relief-body-lotion-unscented-body-lotion'
  and (short_desc_en like '%Others%' or short_desc_ar like '%Others%');
update public.products set
  short_desc_en = 'A daily face-and-body cream from Embryolisse that hydrates and softens in one step.',
  short_desc_ar = 'كريم يومي للوجه والجسم من Embryolisse يرطب وينعّم في خطوة واحدة.'
where slug = 'embryolisse-lait-creme-concentre-daily-face-and-body-cream'
  and (short_desc_en like '%Others%' or short_desc_ar like '%Others%');
update public.products set
  short_desc_en = 'A honey-and-yogurt body moisturizer from SheaMoisture that keeps skin soft without a greasy film.',
  short_desc_ar = 'مرطب جسم بالعسل والزبادي من SheaMoisture يسيب البشرة ناعمة من غير ملمس دهني.'
where slug = 'manuka-shea-moisture'
  and (short_desc_en like '%Others%' or short_desc_ar like '%Others%');
update public.products set
  short_desc_en = 'A treatment masque from SheaMoisture with Jamaican black castor oil — deep weekly care for softer, stronger-looking hair.',
  short_desc_ar = 'ماسك علاجي من SheaMoisture بزيت الخروع الأسود الجامايكي — عناية عميقة أسبوعية لشعر أنعم وأقوى.'
where slug = 'sheamoisture-jamaican-black-castor'
  and (short_desc_en like '%Others%' or short_desc_ar like '%Others%');
update public.products set
  short_desc_en = 'A six-piece minis kit — a full routine in travel sizes.',
  short_desc_ar = 'كيت من 6 قطع ميني — روتين كامل بأحجام سفر.'
where slug = 'the-youth-system™-6-piece-minis-kit'
  and (short_desc_en like '%Others%' or short_desc_ar like '%Others%');
update public.products set
  short_desc_en = 'A lightweight honey-infused hair serum that smooths ends and calms frizz.',
  short_desc_ar = 'سيروم شعر خفيف بخلاصة العسل ينعّم الأطراف ويهدّي الهيشان.'
where slug = 'hair-repair-serum'
  and (short_desc_en like '%Others%' or short_desc_ar like '%Others%');
update public.products set
  short_desc_en = 'A two-piece snail-mucin duo — cleanse and treat in one box.',
  short_desc_ar = 'ديو من قطعتين بخلاصة الحلزون — تنظيف وعناية في علبة واحدة.'
where slug = 'snail-glow-duo'
  and (short_desc_en like '%Others%' or short_desc_ar like '%Others%');
update public.products set
  short_desc_en = 'A silky serum from Tatcha that absorbs fast and layers easily under moisturizer, day or night.',
  short_desc_ar = 'سيروم حريري من Tatcha سريع الامتصاص ويتحط بسهولة تحت المرطب صباحًا أو مساءً.'
where slug = 'tatcha-the-silk-serum'
  and (short_desc_en like '%Others%' or short_desc_ar like '%Others%');
update public.products set
  short_desc_en = 'A gentle facial scrub from ACURE that polishes away dull surface skin and leaves texture smoother.',
  short_desc_ar = 'مقشر للوجه من ACURE يشيل الطبقة الباهتة برفق ويسيب البشرة أنعم ملمسًا.'
where slug = 'acure-brightening-facial-scrub'
  and (short_desc_en like '%Others%' or short_desc_ar like '%Others%');
update public.products set
  short_desc_en = 'A satin set — gentle on hair and skin while you sleep.',
  short_desc_ar = 'سِت ساتان — لطيف على الشعر والبشرة وإنتي نايمة.'
where slug = 'satin-set-1'
  and (short_desc_en like '%Others%' or short_desc_ar like '%Others%');
update public.products set
  short_desc_en = 'A rich moisturizer-and-primer in one from Bobbi Brown that hydrates and preps skin so makeup sits smoothly.',
  short_desc_ar = 'مرطب وبرايمر في منتج واحد من Bobbi Brown يرطب البشرة ويجهّزها عشان المكياج يمشي عليها بسلاسة.'
where slug = 'bobbi-brown-vitamin-enriched-face-base'
  and (short_desc_en like '%Others%' or short_desc_ar like '%Others%');
update public.products set
  short_desc_en = 'An eau de parfum from Ariana Grande — a sweet floral-fruity spray with a soft, lasting trail.',
  short_desc_ar = 'او دو بارفان من Ariana Grande — رشة زهرية فاكهية حلوة بأثر ناعم وثابت.'
where slug = 'ariana-grande-ari-eau-de-parfum-spray'
  and (short_desc_en like '%Others%' or short_desc_ar like '%Others%');
update public.products set
  short_desc_en = 'A four-step snail-mucin routine kit in one box.',
  short_desc_ar = 'كيت من 4 خطوات بخلاصة الحلزون في علبة واحدة.'
where slug = 'all-about-snail-kit-4-step'
  and (short_desc_en like '%Others%' or short_desc_ar like '%Others%');

-- 6. retire the catch-all bucket so it can never render as a brand
--    (the storefront also guards this in src/features/catalog/house-brand.ts)
update public.brands set active = false where slug = 'others';

commit;

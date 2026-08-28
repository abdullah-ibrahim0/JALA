-- ============================================================================
-- JALA — seed data. Run AFTER schema.sql. Safe to re-run:
-- lookup rows upsert by slug; the product catalog seeds only when empty.
-- Prices are realistic EGP retail (2026) and fully editable in the admin.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Settings (single row)
-- ---------------------------------------------------------------------------
insert into public.settings (
  id, store_name_en, store_name_ar, whatsapp_number, consultation_phone,
  instapay_handle, wallet_numbers, free_shipping_threshold_egp, cod_fee_egp,
  homepage_sections
) values (
  true, 'JALA', 'جالا', '01012398333', '01012398333',
  'jala@instapay', array['01012398333'], 1500, 20,
  '[
    {"key": "offers", "enabled": true, "sort_order": 1},
    {"key": "brands", "enabled": true, "sort_order": 2},
    {"key": "categories", "enabled": true, "sort_order": 3},
    {"key": "new_arrivals", "enabled": true, "sort_order": 4},
    {"key": "best_sellers", "enabled": true, "sort_order": 5},
    {"key": "concerns", "enabled": true, "sort_order": 6},
    {"key": "bundles", "enabled": false, "sort_order": 7},
    {"key": "consultation", "enabled": true, "sort_order": 8}
  ]'::jsonb
)
on conflict (id) do update set
  whatsapp_number = excluded.whatsapp_number,
  consultation_phone = excluded.consultation_phone,
  instapay_handle = excluded.instapay_handle,
  wallet_numbers = excluded.wallet_numbers;

-- ---------------------------------------------------------------------------
-- Shipping zones — all 27 governorates (BRIEF §6.1)
-- ---------------------------------------------------------------------------
insert into public.shipping_zones (slug, name_en, name_ar, fee_egp, cod_fee_egp, eta_days_min, eta_days_max, sort_order) values
  ('cairo',          'Cairo',          'القاهرة',        60, 20, 1, 3, 1),
  ('giza',           'Giza',           'الجيزة',         60, 20, 1, 3, 2),
  ('alexandria',     'Alexandria',     'الإسكندرية',     70, 20, 2, 4, 3),
  ('qalyubia',       'Qalyubia',       'القليوبية',      65, 20, 2, 4, 4),
  ('sharqia',        'Sharqia',        'الشرقية',        75, 20, 2, 4, 5),
  ('dakahlia',       'Dakahlia',       'الدقهلية',       75, 20, 2, 4, 6),
  ('gharbia',        'Gharbia',        'الغربية',        75, 20, 2, 4, 7),
  ('monufia',        'Monufia',        'المنوفية',       75, 20, 2, 4, 8),
  ('beheira',        'Beheira',        'البحيرة',        80, 20, 2, 5, 9),
  ('kafr-el-sheikh', 'Kafr El Sheikh', 'كفر الشيخ',      80, 20, 2, 5, 10),
  ('damietta',       'Damietta',       'دمياط',          80, 20, 2, 5, 11),
  ('port-said',      'Port Said',      'بورسعيد',        80, 20, 2, 5, 12),
  ('ismailia',       'Ismailia',       'الإسماعيلية',    80, 20, 2, 5, 13),
  ('suez',           'Suez',           'السويس',         80, 20, 2, 5, 14),
  ('beni-suef',      'Beni Suef',      'بني سويف',       90, 20, 3, 6, 15),
  ('faiyum',         'Faiyum',         'الفيوم',         90, 20, 3, 6, 16),
  ('minya',          'Minya',          'المنيا',         95, 20, 3, 6, 17),
  ('asyut',          'Asyut',          'أسيوط',          95, 20, 3, 6, 18),
  ('sohag',          'Sohag',          'سوهاج',         100, 20, 3, 6, 19),
  ('qena',           'Qena',           'قنا',           100, 20, 3, 6, 20),
  ('luxor',          'Luxor',          'الأقصر',        100, 20, 3, 6, 21),
  ('aswan',          'Aswan',          'أسوان',         110, 20, 4, 7, 22),
  ('red-sea',        'Red Sea',        'البحر الأحمر',  120, 20, 4, 7, 23),
  ('matrouh',        'Matrouh',        'مطروح',         120, 20, 4, 7, 24),
  ('north-sinai',    'North Sinai',    'شمال سيناء',    130, 20, 4, 7, 25),
  ('south-sinai',    'South Sinai',    'جنوب سيناء',    130, 20, 4, 7, 26),
  ('new-valley',     'New Valley',     'الوادي الجديد', 130, 20, 4, 7, 27)
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------------
-- Categories
-- ---------------------------------------------------------------------------
insert into public.categories (slug, name_en, name_ar, sort_order) values
  ('skincare', 'Skincare', 'العناية بالبشرة', 1),
  ('makeup',   'Makeup',   'المكياج',          2),
  ('hair',     'Hair',     'الشعر',            3),
  ('body',     'Body',     'الجسم',            4)
on conflict (slug) do nothing;

insert into public.categories (slug, parent_id, name_en, name_ar, sort_order)
select v.slug, (select id from public.categories where slug = 'skincare'), v.name_en, v.name_ar, v.sort_order
from (values
  ('cleanser',    'Cleansers',          'المنظفات',                1),
  ('toner',       'Toners & Pads',      'التونر والبادات',         2),
  ('serum',       'Serums & Ampoules',  'السيروم والأمبولات',      3),
  ('moisturizer', 'Moisturizers',       'المرطبات',                4),
  ('sun-care',    'Sun Care',           'الواقي من الشمس',         5),
  ('mask',        'Masks',              'الماسكات',                6),
  ('eye-lip',     'Eye & Lip Care',     'العناية بالعين والشفاه',  7)
) as v(slug, name_en, name_ar, sort_order)
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------------
-- Brands — owner's list, normalized (DECISIONS D-006). Arabic aliases are the
-- spellings Egyptian customers actually type (BRIEF §6.2).
-- verified=false rows await owner confirmation of the brand name.
-- ---------------------------------------------------------------------------
insert into public.brands (slug, name_en, name_ar, country, featured, verified, sort_order, search_aliases) values
  ('cosrx',            'COSRX',             null, 'South Korea', true,  true,  1,  array['كوزركس','كوزراكس','cosrex','كوسركس']),
  ('anua',             'Anua',              null, 'South Korea', true,  true,  2,  array['انوا','أنوا','انيوا']),
  ('beauty-of-joseon', 'Beauty of Joseon',  null, 'South Korea', true,  true,  3,  array['بيوتي اوف جوسون','جوسون','beauty of jeason','بيوتى اوف جوسون']),
  ('medicube',         'medicube',          null, 'South Korea', true,  true,  4,  array['ميديكيوب','ميدي كيوب']),
  ('torriden',         'Torriden',          null, 'South Korea', true,  true,  5,  array['توريدن','تورايدن']),
  ('round-lab',        'ROUND LAB',         null, 'South Korea', true,  true,  6,  array['راوند لاب','روند لاب','roundlab']),
  ('isntree',          'Isntree',           null, 'South Korea', false, true,  7,  array['اسنتري','ايزنتري','isntry']),
  ('some-by-mi',       'SOME BY MI',        null, 'South Korea', false, true,  8,  array['سام باي مي','سوم باي مي','some by me']),
  ('axis-y',           'AXIS-Y',            null, 'South Korea', false, true,  9,  array['اكسيس واي','أكسيس واي','axis y']),
  ('tirtir',           'TIRTIR',            null, 'South Korea', true,  true,  10, array['تيرتير','تير تير']),
  ('im-from',          'I''m from',         null, 'South Korea', false, true,  11, array['ايم فروم','i am from','im from']),
  ('mixsoon',          'mixsoon',           null, 'South Korea', false, true,  12, array['ميكسون','مكسون']),
  ('purito',           'PURITO',            null, 'South Korea', false, true,  13, array['بيوريتو','بوريتو','pourito']),
  ('skin1004',         'SKIN1004',          null, 'South Korea', true,  false, 14, array['سكين 1004','سكين1004','centella','سنتيلا']),
  ('haruharu-wonder',  'Haruharu Wonder',   null, 'South Korea', false, true,  15, array['هارو هارو','هاروهارو','haru haru']),
  ('dr-althea',        'Dr. Althea',        null, 'South Korea', false, true,  16, array['دكتور الثيا','د. الثيا','dr althea']),
  ('tocobo',           'TOCOBO',            null, 'South Korea', false, true,  17, array['توكوبو','توكبو']),
  ('mary-and-may',     'MARY&MAY',          null, 'South Korea', false, true,  18, array['ماري اند ماي','ماري أند ماي','mary and may']),
  ('celimax',          'celimax',           null, 'South Korea', false, true,  19, array['سيليماكس','سيلي ماكس']),
  ('glow-recipe',      'Glow Recipe',       null, 'United States', true, true, 20, array['جلو ريسيبي','غلو ريسيبي','glow recipy']),
  ('numbuzin',         'numbuzin',          null, 'South Korea', false, true,  21, array['نامبوزين','نمبوزين']),
  ('paulas-choice',    'Paula''s Choice',   null, 'United States', false, true, 22, array['بولاز تشويس','بولا تشويس','poula choice','باولا تشويس']),
  ('eqqualberry',      'EQQUALBERRY',       null, 'South Korea', false, true,  23, array['ايكوال بيري','إيكوال بيري','equal berry','eqqual berry']),
  ('arencia',          'Arencia',           null, 'South Korea', false, true,  24, array['ارينسيا','أرينسيا']),
  ('farmstay',         'FARMSTAY',          null, 'South Korea', false, true,  25, array['فارم ستاي','فارمستاي','farm stay']),
  ('epii',             'Epii',              null, null,          false, false, 26, array['ايبي','إيبي']),
  ('seoul-1988',       'Seoul 1988',        null, null,          false, false, 27, array['سول 1988','سيول 1988']),
  ('tresia',           'Tresia',            null, null,          false, false, 28, array['تريسيا','تريزيا'])
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------------
-- Products + variants + images — seeds only when the catalog is empty.
-- Image paths point at the product-images bucket; files are uploaded by the
-- media pipeline (the storefront renders a branded placeholder until then).
-- ---------------------------------------------------------------------------
do $$
declare
  seed jsonb := '[
    {"slug":"cosrx-advanced-snail-96-mucin-power-essence","brand":"cosrx","category":"serum","name":"Advanced Snail 96 Mucin Power Essence","short_en":"Lightweight snail mucin essence for plump, recovered skin.","short_ar":"إسنس خفيف بمخاط الحلزون يساعد على ترطيب البشرة واستعادة نضارتها.","concerns":["dryness","aging"],"best":true,"featured":true,"variants":[{"label":"100 ml","price":899,"compare":1050,"stock":40}]},
    {"slug":"cosrx-low-ph-good-morning-gel-cleanser","brand":"cosrx","category":"cleanser","name":"Low pH Good Morning Gel Cleanser","short_en":"Gentle daily gel cleanser at skin-friendly pH.","short_ar":"غسول جل لطيف للاستخدام اليومي بدرجة حموضة مناسبة للبشرة.","concerns":["acne","oiliness"],"best":true,"variants":[{"label":"150 ml","price":450,"stock":60}]},
    {"slug":"anua-heartleaf-77-soothing-toner","brand":"anua","category":"toner","name":"Heartleaf 77% Soothing Toner","short_en":"Calming toner with 77% heartleaf for stressed, reactive skin.","short_ar":"تونر مهدئ بخلاصة الهارتليف 77% يساعد على تهدئة البشرة المجهدة.","concerns":["sensitivity","acne"],"best":true,"featured":true,"variants":[{"label":"250 ml","price":999,"compare":1150,"stock":35}]},
    {"slug":"anua-heartleaf-pore-control-cleansing-oil","brand":"anua","category":"cleanser","name":"Heartleaf Pore Control Cleansing Oil","short_en":"First-cleanse oil that melts sunscreen and blackheads.","short_ar":"زيت تنظيف أولي يذيب واقي الشمس ويساعد على تنظيف المسام.","concerns":["oiliness","acne"],"variants":[{"label":"200 ml","price":1050,"stock":30}]},
    {"slug":"beauty-of-joseon-relief-sun-rice-probiotics","brand":"beauty-of-joseon","category":"sun-care","name":"Relief Sun: Rice + Probiotics SPF50+ PA++++","short_en":"Featherlight daily sunscreen with rice extract — no white cast.","short_ar":"واقي شمس يومي خفيف بخلاصة الأرز — بدون طبقة بيضاء.","concerns":["sensitivity"],"best":true,"featured":true,"variants":[{"label":"50 ml","price":750,"stock":80}]},
    {"slug":"beauty-of-joseon-glow-deep-serum","brand":"beauty-of-joseon","category":"serum","name":"Glow Deep Serum: Rice + Alpha Arbutin","short_en":"Targets dark spots and uneven tone with alpha arbutin.","short_ar":"سيروم يستهدف التصبغات وتوحيد لون البشرة بالألفا أربوتين.","concerns":["pigmentation"],"variants":[{"label":"30 ml","price":850,"stock":45}]},
    {"slug":"medicube-zero-pore-pads-2","brand":"medicube","category":"toner","name":"Zero Pore Pads 2.0","short_en":"Dual-textured toner pads that visibly refine pores.","short_ar":"بادات تونر بملمسين تساعد على تنقية المسام وتنعيم البشرة.","concerns":["oiliness","acne"],"best":true,"variants":[{"label":"70 pads","price":1250,"stock":25}]},
    {"slug":"medicube-collagen-niacinamide-jelly-cream","brand":"medicube","category":"moisturizer","name":"Collagen Niacinamide Jelly Cream","short_en":"Bouncy jelly cream for a glass-skin finish.","short_ar":"كريم جيلي منعش يمنح البشرة مظهرًا مشرقًا ومشدودًا.","concerns":["aging","dryness"],"featured":true,"variants":[{"label":"110 ml","price":1450,"stock":20}]},
    {"slug":"torriden-dive-in-serum","brand":"torriden","category":"serum","name":"DIVE-IN Low Molecular Hyaluronic Acid Serum","short_en":"Five sizes of hyaluronic acid for deep, fast hydration.","short_ar":"سيروم بخمسة أحجام من الهيالورونيك لترطيب عميق وسريع.","concerns":["dryness"],"best":true,"variants":[{"label":"50 ml","price":950,"stock":50}]},
    {"slug":"torriden-dive-in-soothing-cream","brand":"torriden","category":"moisturizer","name":"DIVE-IN Soothing Cream","short_en":"Cooling gel-cream that locks in the DIVE-IN routine.","short_ar":"كريم جل منعش يحبس الترطيب داخل البشرة.","concerns":["dryness","sensitivity"],"variants":[{"label":"100 ml","price":890,"stock":30}]},
    {"slug":"round-lab-1025-dokdo-toner","brand":"round-lab","category":"toner","name":"1025 Dokdo Toner","short_en":"Mild deep-sea water toner for daily hydration and gentle exfoliation.","short_ar":"تونر لطيف بمياه البحر العميقة لترطيب يومي وتقشير خفيف.","concerns":["dryness","sensitivity"],"best":true,"variants":[{"label":"200 ml","price":780,"stock":45},{"label":"500 ml","price":1400,"stock":15}]},
    {"slug":"round-lab-birch-juice-moisturizing-sunscreen","brand":"round-lab","category":"sun-care","name":"Birch Juice Moisturizing Sunscreen SPF50+","short_en":"Hydrating chemical sunscreen that wears like a moisturizer.","short_ar":"واقي شمس مرطب بملمس الكريم اليومي الخفيف.","concerns":["dryness"],"variants":[{"label":"50 ml","price":820,"stock":40}]},
    {"slug":"isntree-hyaluronic-acid-toner-plus","brand":"isntree","category":"toner","name":"Hyaluronic Acid Toner Plus","short_en":"Layerable hydrating toner with 8 types of hyaluronic acid.","short_ar":"تونر ترطيب قابل للتكرار بثمانية أنواع من الهيالورونيك.","concerns":["dryness"],"variants":[{"label":"200 ml","price":850,"stock":35}]},
    {"slug":"some-by-mi-aha-bha-pha-30-days-miracle-toner","brand":"some-by-mi","category":"toner","name":"AHA·BHA·PHA 30 Days Miracle Toner","short_en":"Gentle triple-acid toner for breakout-prone skin.","short_ar":"تونر بثلاثة أحماض لطيفة يساعد البشرة المعرضة للحبوب.","concerns":["acne","oiliness"],"variants":[{"label":"150 ml","price":680,"compare":800,"stock":50}]},
    {"slug":"axis-y-dark-spot-correcting-glow-serum","brand":"axis-y","category":"serum","name":"Dark Spot Correcting Glow Serum","short_en":"5% niacinamide serum designed for post-blemish marks.","short_ar":"سيروم نياسيناميد 5% مصمم لآثار الحبوب والبقع الداكنة.","concerns":["pigmentation"],"best":true,"variants":[{"label":"50 ml","price":780,"stock":55}]},
    {"slug":"tirtir-mask-fit-red-cushion","brand":"tirtir","category":"makeup","name":"Mask Fit Red Cushion","short_en":"The viral 72-hour wear cushion foundation.","short_ar":"كوشن الفاونديشن الشهير بثبات يصل إلى 72 ساعة.","concerns":[],"featured":true,"variants":[{"label":"17C Porcelain","shade":"#F3DDCE","price":1550,"stock":15},{"label":"21N Ivory","shade":"#EFD0B8","price":1550,"stock":20},{"label":"23N Sand","shade":"#E4BC9C","price":1550,"stock":18}]},
    {"slug":"im-from-rice-toner","brand":"im-from","category":"toner","name":"Rice Toner","short_en":"77.78% rice extract for glow and gentle brightening.","short_ar":"تونر بخلاصة الأرز 77.78% لإشراقة طبيعية وتفتيح لطيف.","concerns":["pigmentation","dryness"],"variants":[{"label":"150 ml","price":990,"stock":30}]},
    {"slug":"mixsoon-bean-essence","brand":"mixsoon","category":"serum","name":"Bean Essence","short_en":"Fermented bean essence for smooth texture and bounce.","short_ar":"إسنس الفول المخمر لملمس ناعم وبشرة نضرة.","concerns":["dryness","aging"],"variants":[{"label":"50 ml","price":880,"stock":25}]},
    {"slug":"purito-daily-soft-touch-sunscreen","brand":"purito","category":"sun-care","name":"Daily Soft Touch Sunscreen SPF50+","short_en":"Soft-finish mineral-feel sunscreen for sensitive skin.","short_ar":"واقي شمس بملمس ناعم مناسب للبشرة الحساسة.","concerns":["sensitivity"],"variants":[{"label":"60 ml","price":650,"stock":45}]},
    {"slug":"skin1004-madagascar-centella-ampoule","brand":"skin1004","category":"serum","name":"Madagascar Centella Ampoule","short_en":"Single-ingredient centella ampoule that calms and repairs.","short_ar":"أمبول السنتيلا أحادي المكوّن يهدئ البشرة ويساعدها على التعافي.","concerns":["sensitivity","acne"],"best":true,"variants":[{"label":"100 ml","price":920,"stock":40}]},
    {"slug":"haruharu-wonder-black-rice-hyaluronic-toner","brand":"haruharu-wonder","category":"toner","name":"Black Rice Hyaluronic Toner","short_en":"Fermented black rice toner for hydration and glow.","short_ar":"تونر الأرز الأسود المخمر للترطيب والإشراق.","concerns":["dryness"],"variants":[{"label":"150 ml","price":720,"stock":35}]},
    {"slug":"dr-althea-345-relief-cream","brand":"dr-althea","category":"moisturizer","name":"345 Relief Cream","short_en":"The derm-favorite barrier cream for redness and irritation.","short_ar":"كريم الحاجز الشهير يساعد على تهدئة الاحمرار والتهيج.","concerns":["sensitivity","acne"],"best":true,"variants":[{"label":"50 ml","price":850,"stock":40}]},
    {"slug":"tocobo-bio-watery-sun-cream","brand":"tocobo","category":"sun-care","name":"Bio Watery Sun Cream SPF50+","short_en":"Watery, fast-absorbing daily sunscreen.","short_ar":"واقي شمس مائي سريع الامتصاص للاستخدام اليومي.","concerns":["oiliness"],"variants":[{"label":"50 ml","price":690,"stock":50}]},
    {"slug":"mary-and-may-lemon-niacinamide-wash-off-pack","brand":"mary-and-may","category":"mask","name":"Lemon Niacinamide Glow Wash Off Pack","short_en":"Brightening clay pack with lemon and niacinamide.","short_ar":"ماسك طيني منير بالليمون والنياسيناميد.","concerns":["pigmentation"],"variants":[{"label":"125 g","price":750,"stock":25}]},
    {"slug":"celimax-the-real-noni-energy-ampoule","brand":"celimax","category":"serum","name":"The Real Noni Energy Ampoule","short_en":"Noni fruit ampoule for tired, dull skin.","short_ar":"أمبول فاكهة النوني للبشرة المجهدة والباهتة.","concerns":["aging"],"variants":[{"label":"30 ml","price":820,"stock":30}]},
    {"slug":"glow-recipe-watermelon-glow-niacinamide-dew-drops","brand":"glow-recipe","category":"serum","name":"Watermelon Glow Niacinamide Dew Drops","short_en":"The cult highlighter-serum hybrid for dewy glow.","short_ar":"السيروم الشهير الذي يمنح إشراقة ندية فورية.","concerns":["pigmentation"],"featured":true,"variants":[{"label":"40 ml","price":2450,"stock":12}]},
    {"slug":"numbuzin-no3-skin-softening-serum","brand":"numbuzin","category":"serum","name":"No.3 Skin Softening Serum","short_en":"Fermented serum that smooths texture like a filter.","short_ar":"سيروم مخمر ينعّم ملمس البشرة ويصفّيها.","concerns":["aging","pigmentation"],"variants":[{"label":"50 ml","price":1150,"stock":22}]},
    {"slug":"paulas-choice-2-bha-liquid-exfoliant","brand":"paulas-choice","category":"serum","name":"Skin Perfecting 2% BHA Liquid Exfoliant","short_en":"The gold-standard salicylic acid exfoliant for clogged pores.","short_ar":"مقشر الساليسيليك الأشهر للمسام المسدودة والرؤوس السوداء.","concerns":["acne","oiliness"],"variants":[{"label":"118 ml","price":1950,"stock":18}]},
    {"slug":"eqqualberry-swimming-pool-toner","brand":"eqqualberry","category":"toner","name":"Swimming Pool Toner","short_en":"Ultra-clean hydrating toner for barrier comfort.","short_ar":"تونر ترطيب نقي المكونات يريح حاجز البشرة.","concerns":["dryness","sensitivity"],"variants":[{"label":"300 ml","price":950,"stock":25}]},
    {"slug":"arencia-fresh-green-grinding-cleanser","brand":"arencia","category":"cleanser","name":"Fresh Green Grinding Cleanser","short_en":"Fresh-made mochi cleanser with real botanicals.","short_ar":"غسول الموتشي الطازج بمكونات نباتية حقيقية.","concerns":["oiliness"],"variants":[{"label":"120 g","price":990,"stock":20}]},
    {"slug":"farmstay-ceramide-firming-eye-cream","brand":"farmstay","category":"eye-lip","name":"Ceramide Firming Eye Cream","short_en":"Budget-friendly ceramide eye cream for fine lines.","short_ar":"كريم عيون بالسيراميد بسعر مناسب للخطوط الرقيقة.","concerns":["aging"],"variants":[{"label":"50 ml","price":380,"stock":35}]}
  ]'::jsonb;
  p jsonb;
  v jsonb;
  v_product_id uuid;
  v_brand_id uuid;
  v_category_id uuid;
  v_first boolean;
begin
  if exists (select 1 from public.products limit 1) then
    raise notice 'products already seeded — skipping catalog seed';
    return;
  end if;

  for p in select * from jsonb_array_elements(seed) loop
    select id into v_brand_id from public.brands where slug = p ->> 'brand';
    select id into v_category_id from public.categories where slug = p ->> 'category';
    if v_brand_id is null or v_category_id is null then
      raise exception 'seed references missing brand/category for %', p ->> 'slug';
    end if;

    insert into public.products (
      slug, brand_id, category_id, name_en, short_desc_en, short_desc_ar,
      skin_concerns, best_seller, featured
    ) values (
      p ->> 'slug', v_brand_id, v_category_id, p ->> 'name',
      p ->> 'short_en', p ->> 'short_ar',
      coalesce((select array_agg(x) from jsonb_array_elements_text(p -> 'concerns') x), '{}'),
      coalesce((p ->> 'best')::boolean, false),
      coalesce((p ->> 'featured')::boolean, false)
    ) returning id into v_product_id;

    v_first := true;
    for v in select * from jsonb_array_elements(p -> 'variants') loop
      insert into public.product_variants (
        product_id, label_en, shade_hex, price_egp, compare_at_price_egp,
        stock_qty, is_default, sort_order
      ) values (
        v_product_id, v ->> 'label', v ->> 'shade',
        (v ->> 'price')::integer, (v ->> 'compare')::integer,
        coalesce((v ->> 'stock')::integer, 0), v_first,
        coalesce((v ->> 'sort')::integer, 0)
      );
      v_first := false;
    end loop;

    insert into public.product_images (product_id, path, alt_en, sort_order)
    values (v_product_id, 'products/' || (p ->> 'slug') || '/1.webp', p ->> 'name', 0);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Promotions — two live offers so the Offers section renders real savings
-- ---------------------------------------------------------------------------
insert into public.promotions (name, type, value, scope, target_id, badge_en, badge_ar, starts_at, ends_at, active)
select 'K-Beauty Toner Week -15%', 'percent', 15, 'category',
  (select id from public.categories where slug = 'toner'),
  'Toner Week', 'أسبوع التونر', now() - interval '1 day', now() + interval '13 days', true
where not exists (select 1 from public.promotions where name = 'K-Beauty Toner Week -15%');

insert into public.promotions (name, type, value, scope, target_id, badge_en, badge_ar, starts_at, ends_at, active)
select 'COSRX Brand Days -10%', 'percent', 10, 'brand',
  (select id from public.brands where slug = 'cosrx'),
  'Brand Days', 'أيام الماركة', now() - interval '1 day', now() + interval '6 days', true
where not exists (select 1 from public.promotions where name = 'COSRX Brand Days -10%');

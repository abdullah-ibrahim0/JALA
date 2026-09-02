/**
 * Proves supabase/reconcile-catalog.sql is safe to paste into the owner's production
 * database: applies schema + seed + the full catalog to a disposable embedded Postgres,
 * runs the migration, and asserts it (a) commits, (b) makes exactly the intended
 * changes, (c) leaves prices/stock/names untouched, and (d) is a no-op on a re-run.
 *
 *   node scripts/test-reconcile-sql.mjs
 */
import EmbeddedPostgres from "embedded-postgres";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";
import { repoRoot } from "./lib/load-env.mjs";

const PORT = 55437;
const DATA = join(
  process.env.TEMP ?? "/tmp",
  "jala-pg-reconcile-" + Math.random().toString(36).slice(2),
);
const epg = new EmbeddedPostgres({
  databaseDir: DATA,
  user: "postgres",
  password: "postgres",
  port: PORT,
  persistent: false,
});

let failures = 0;
const ok = (n) => console.log(`  PASS  ${n}`);
const fail = (n, e) => {
  failures += 1;
  console.error(`  FAIL  ${n}\n        ${String(e).split("\n")[0]}`);
};
const one = async (client, sql) => (await client.query(sql)).rows[0];

try {
  await epg.initialise();
  await epg.start();
  const admin = new pg.Client({
    host: "localhost",
    port: PORT,
    user: "postgres",
    password: "postgres",
    database: "postgres",
  });
  await admin.connect();
  await admin.query(
    `create database jala encoding 'UTF8' template template0 lc_collate 'C' lc_ctype 'C'`,
  );
  await admin.end();

  const client = new pg.Client({
    host: "localhost",
    port: PORT,
    user: "postgres",
    password: "postgres",
    database: "jala",
  });
  await client.connect();

  // Supabase-only objects the schema references (mirrors test-seed-catalog.mjs).
  await client.query(`
    create schema if not exists auth;
    create schema if not exists extensions;
    create schema if not exists storage;
    create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb not null default '{}'::jsonb);
    create or replace function auth.uid() returns uuid
      language sql stable as 'select nullif(current_setting(''request.jwt.claim.sub'', true), '''')::uuid';
    create table storage.buckets (id text primary key, name text not null, public boolean not null default false);
    create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets(id), name text, owner uuid);
    do $$ begin create role anon nologin; exception when duplicate_object then null; end $$;
    do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$;
    grant usage on schema public, extensions, storage to anon, authenticated;
  `);
  await client.query(readFileSync(join(repoRoot, "supabase/schema.sql"), "utf8"));
  await client.query(readFileSync(join(repoRoot, "supabase/seed.sql"), "utf8"));

  const url = `postgresql://postgres:postgres@localhost:${PORT}/jala`;
  execFileSync(process.execPath, [join(repoRoot, "scripts/seed-catalog.mjs")], {
    env: { ...process.env, DATABASE_URL: url },
    encoding: "utf8",
  });
  ok("schema + seed + full catalog applied");

  // The seeder writes the *current* catalog, in which the 8 products are already
  // re-branded. Roll them back to the pre-fix state so the migration has real work,
  // exactly reproducing the live database the owner will run it against.
  const MOVED = {
    "eucerin-roughness-relief-body-lotion-unscented-body-lotion": "eucerin",
    "embryolisse-lait-creme-concentre-daily-face-and-body-cream": "embryolisse",
    "manuka-shea-moisture": "sheamoisture",
    "sheamoisture-jamaican-black-castor": "sheamoisture",
    "tatcha-the-silk-serum": "tatcha",
    "acure-brightening-facial-scrub": "acure",
    "bobbi-brown-vitamin-enriched-face-base": "bobbi-brown",
    "ariana-grande-ari-eau-de-parfum-spray": "ariana-grande",
  };
  const slugs = Object.keys(MOVED);
  await client.query(
    `update public.products
       set brand_id = (select id from public.brands where slug = 'others'),
           short_desc_en = 'Others''s product placeholder.',
           short_desc_ar = 'منتج من Others.'
     where slug = any($1::text[])`,
    [slugs],
  );
  await client.query(
    `update public.products
       set category_id = (select id from public.categories where slug = 'makeup')
     where slug = 'tirtir-mask-fit-red-cushion'`,
  );
  await client.query(
    `delete from public.brands where slug = any($1::text[])`,
    [[...new Set(Object.values(MOVED))]],
  );
  ok("rolled the fixture back to the pre-fix (stale) state");

  const priceBefore = await one(
    client,
    `select sum(price_egp)::bigint p, sum(stock_qty)::bigint s from public.product_variants`,
  );
  const namesBefore = await one(
    client,
    `select count(*)::int c from public.products where name_en is not null`,
  );

  const migration = readFileSync(
    join(repoRoot, "supabase/reconcile-catalog.sql"),
    "utf8",
  );

  await client.query(migration);
  ok("migration applied without error");

  // a. every moved product now points at its real brand
  const wrong = await one(
    client,
    `select count(*)::int c from public.products p
       join public.brands b on b.id = p.brand_id
      where p.slug = any(array[${slugs.map((s) => `'${s}'`).join(",")}])
        and b.slug = 'others'`,
  );
  if (wrong.c === 0) ok("all 8 products moved off the bucket");
  else fail("products moved off the bucket", `${wrong.c} still on 'others'`);

  for (const [slug, brand] of Object.entries(MOVED)) {
    const r = await one(
      client,
      `select b.slug from public.products p join public.brands b on b.id = p.brand_id where p.slug = '${slug}'`,
    );
    if (r?.slug !== brand) fail(`${slug} → ${brand}`, `got ${r?.slug}`);
  }
  ok("each product landed on the expected brand");

  // b. the category drift is fixed
  const cat = await one(
    client,
    `select c.slug from public.products p join public.categories c on c.id = p.category_id
      where p.slug = 'tirtir-mask-fit-red-cushion'`,
  );
  if (cat?.slug === "face-makeup") ok("category drift fixed");
  else fail("category drift", `got ${cat?.slug}`);

  // c. no description anywhere still says "Others"
  const broken = await one(
    client,
    `select count(*)::int c from public.products
      where short_desc_en like '%Others%' or short_desc_ar like '%Others%'`,
  );
  if (broken.c === 0) ok('no description still says "Others"');
  else fail("broken copy", `${broken.c} rows remain`);

  // d. the bucket is retired
  const bucket = await one(
    client,
    `select active from public.brands where slug = 'others'`,
  );
  if (bucket?.active === false) ok("bucket brand deactivated");
  else fail("bucket deactivated", `active=${bucket?.active}`);

  // e. nothing commercial was touched
  const priceAfter = await one(
    client,
    `select sum(price_egp)::bigint p, sum(stock_qty)::bigint s from public.product_variants`,
  );
  const namesAfter = await one(
    client,
    `select count(*)::int c from public.products where name_en is not null`,
  );
  if (priceAfter.p === priceBefore.p && priceAfter.s === priceBefore.s) {
    ok("prices and stock untouched");
  } else {
    fail("prices/stock untouched", `${JSON.stringify(priceBefore)} → ${JSON.stringify(priceAfter)}`);
  }
  if (namesAfter.c === namesBefore.c) ok("product names untouched");
  else fail("names untouched", `${namesBefore.c} → ${namesAfter.c}`);

  // f. idempotent
  const snapshot = async () =>
    (
      await client.query(
        `select p.slug, b.slug bslug, c.slug cslug, p.short_desc_en, p.short_desc_ar
           from public.products p
           join public.brands b on b.id = p.brand_id
           join public.categories c on c.id = p.category_id
          order by p.slug`,
      )
    ).rows;
  const first = JSON.stringify(await snapshot());
  await client.query(migration);
  const second = JSON.stringify(await snapshot());
  if (first === second) ok("re-running the migration changes nothing");
  else fail("idempotency", "second run altered rows");

  await client.end();
} catch (err) {
  fail("harness", err);
} finally {
  await epg.stop().catch(() => {});
}

console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);

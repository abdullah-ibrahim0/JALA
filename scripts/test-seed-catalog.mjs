/**
 * End-to-end test for seed-catalog.mjs against a disposable embedded Postgres:
 * schema.sql + seed.sql, then the imported catalog, then assertions + a re-run
 * to prove idempotency. Mirrors validate-sql.mjs's Supabase stubs.
 */
import EmbeddedPostgres from "embedded-postgres";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";

const ROOT = "c:/Users/Lenovo/Documents/Cosmetics";
const PORT = 55434;
const DATA = join(
  process.env.TEMP ?? "/tmp",
  "jala-pg-seed-" + Math.random().toString(36).slice(2),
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
  failures++;
  console.error(`  FAIL  ${n}\n        ${String(e).split("\n")[0]}`);
};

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
  await client.query(readFileSync(join(ROOT, "supabase/schema.sql"), "utf8"));
  await client.query(readFileSync(join(ROOT, "supabase/seed.sql"), "utf8"));
  const before = Number(
    (await client.query("select count(*) c from public.products")).rows[0].c,
  );
  ok(`schema + original seed applied (${before} products)`);

  const url = `postgresql://postgres:postgres@localhost:${PORT}/jala`;
  const run = () =>
    execFileSync(process.execPath, [join(ROOT, "scripts/seed-catalog.mjs")], {
      env: { ...process.env, DATABASE_URL: url },
      encoding: "utf8",
    });
  const out1 = run();
  ok("seed-catalog.mjs first run completed");
  const counts = async () => {
    const r = await client.query(
      `select
         (select count(*) from public.products) products,
         (select count(*) from public.product_variants) variants,
         (select count(*) from public.brands) brands,
         (select count(*) from public.categories) categories`,
    );
    return r.rows[0];
  };
  const c1 = await counts();
  const catalog = JSON.parse(
    readFileSync(join(ROOT, "scripts/data/jala-catalog.json"), "utf8"),
  );
  const skipped = Number(
    out1.match(/"productsSkippedExisting": (\d+)/)?.[1] ?? -1,
  );
  if (Number(c1.products) === before + catalog.products.length - skipped)
    ok(`product count ${c1.products} (skipped ${skipped} existing slugs)`);
  else fail("product count", JSON.stringify(c1) + " vs before=" + before);

  const badDefaults = await client.query(
    `select count(*) c from (
       select product_id from public.product_variants group by product_id
       having count(*) filter (where is_default) <> 1) x`,
  );
  if (badDefaults.rows[0].c === "0")
    ok("every product has exactly one default variant");
  else fail("default variants", badDefaults.rows[0].c + " products broken");

  const spot = await client.query(
    `select v.price_egp, v.compare_at_price_egp from public.products p
     join public.product_variants v on v.product_id = p.id
     where p.slug = 'mala-beauty-concealer' and v.label_en = '010'`,
  );
  if (spot.rows[0]?.price_egp === 300) ok("spot price (source 350 → ours 300)");
  else fail("spot price", JSON.stringify(spot.rows));

  const frag = await client.query(
    `select count(*) c from public.products p
     join public.categories c2 on c2.id = p.category_id
     join public.categories parent on parent.id = c2.parent_id
     where parent.slug = 'fragrance'`,
  );
  if (Number(frag.rows[0].c) > 500)
    ok(`fragrance tree populated (${frag.rows[0].c})`);
  else fail("fragrance tree", frag.rows[0].c);

  const searchable = await client.query(
    `select count(*) c from public.products where fts is null`,
  );
  if (searchable.rows[0].c === "0") ok("fts generated for all products");
  else fail("fts", searchable.rows[0].c + " null");

  const browse = await client.query(
    "select product, total_count from public.browse_catalog(null, null, null, null, null, false, 'price_asc', 24, 0)",
  );
  const activeCount = Number(
    (await client.query("select count(*) c from public.products where active"))
      .rows[0].c,
  );
  if (
    browse.rows.length === 24 &&
    Number(browse.rows[0].total_count) === activeCount
  )
    ok(`browse_catalog pages actives (total ${activeCount})`);
  else
    fail(
      "browse_catalog totals",
      `rows=${browse.rows.length} total=${browse.rows[0]?.total_count} active=${activeCount}`,
    );
  const prices = browse.rows.map((r) =>
    Math.min(...r.product.variants.map((v) => v.price_egp)),
  );
  if (prices.every((p, i) => i === 0 || prices[i - 1] <= p))
    ok("browse_catalog price_asc ordering");
  else fail("price ordering", prices.slice(0, 6).join(","));
  const branded = await client.query(
    "select count(*) c from public.browse_catalog(array['fragrance'], null, null, null, null, false, 'new', 60, 0)",
  );
  if (Number(branded.rows[0].c) > 0) ok("browse_catalog category-tree filter");
  else fail("category filter", "0 rows for fragrance");

  run();
  const c2 = await counts();
  if (JSON.stringify(c1) === JSON.stringify(c2))
    ok("second run is a no-op (idempotent)");
  else fail("idempotency", JSON.stringify(c1) + " -> " + JSON.stringify(c2));

  await client.end();
} catch (e) {
  fail("harness", e);
} finally {
  await epg.stop().catch(() => {});
}
console.log(
  failures === 0 ? "\nALL CHECKS PASSED" : `\n${failures} CHECK(S) FAILED`,
);
process.exit(failures === 0 ? 0 : 1);

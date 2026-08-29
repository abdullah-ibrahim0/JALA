/**
 * Validates supabase/schema.sql + seed.sql against a disposable embedded Postgres,
 * with stubbed Supabase `auth`/`storage` schemas, then runs behavioral smoke tests:
 * order creation with server-side totals, stock, transitions, search, RLS.
 */
import EmbeddedPostgres from "embedded-postgres";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";

const ROOT = "c:/Users/Lenovo/Documents/Cosmetics";
const DATA = join(
  process.env.TEMP ?? "/tmp",
  "jala-pg-" + Math.random().toString(36).slice(2),
);

const epg = new EmbeddedPostgres({
  databaseDir: DATA,
  user: "postgres",
  password: "postgres",
  port: 55433,
  persistent: false,
});

let failures = 0;
const ok = (name) => console.log(`  PASS  ${name}`);
const fail = (name, err) => {
  failures++;
  console.error(`  FAIL  ${name}\n        ${String(err).split("\n")[0]}`);
};

async function expectError(client, name, sql, params) {
  try {
    await client.query(sql, params);
    fail(name, "expected an error, none was raised");
  } catch {
    ok(name);
  }
}

try {
  await epg.initialise();
  await epg.start();
  // Windows initdb defaults to WIN1252 — Arabic seed data requires UTF8.
  const admin = new pg.Client({
    host: "localhost",
    port: 55433,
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
    port: 55433,
    user: "postgres",
    password: "postgres",
    database: "jala",
  });
  client.on("error", (e) => console.error("pg client error:", e.message));
  await client.connect();

  // --- Supabase environment stubs -----------------------------------------
  await client.query(`
    create schema if not exists auth;
    create schema if not exists extensions;
    create schema if not exists storage;
    create table auth.users (
      id uuid primary key default gen_random_uuid(),
      email text,
      raw_user_meta_data jsonb not null default '{}'::jsonb
    );
    create or replace function auth.uid() returns uuid
      language sql stable as 'select nullif(current_setting(''request.jwt.claim.sub'', true), '''')::uuid';
    create table storage.buckets (id text primary key, name text not null, public boolean not null default false);
    create table storage.objects (
      id uuid primary key default gen_random_uuid(),
      bucket_id text references storage.buckets(id),
      name text,
      owner uuid
    );
    do $$ begin create role anon nologin; exception when duplicate_object then null; end $$;
    do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$;
    grant usage on schema public, extensions, storage to anon, authenticated;
  `);

  // --- Apply schema (twice: idempotency is part of the contract) ----------
  const schema = readFileSync(join(ROOT, "supabase/schema.sql"), "utf8");
  try {
    await client.query(schema);
    ok("schema.sql applies cleanly");
  } catch (e) {
    fail("schema.sql applies cleanly", e);
    throw e;
  }
  try {
    await client.query(schema);
    ok("schema.sql is idempotent (second run)");
  } catch (e) {
    fail("schema.sql is idempotent (second run)", e);
  }

  // Supabase-like default grants so RLS (not missing GRANTs) is what we test.
  await client.query(`
    grant select, insert, update, delete on all tables in schema public to anon, authenticated;
    grant usage, select on all sequences in schema public to anon, authenticated;
  `);

  // --- Seed (twice) ---------------------------------------------------------
  const seed = readFileSync(join(ROOT, "supabase/seed.sql"), "utf8");
  try {
    await client.query(seed);
    ok("seed.sql applies cleanly");
  } catch (e) {
    fail("seed.sql applies cleanly", e);
    throw e;
  }
  try {
    await client.query(seed);
    ok("seed.sql is idempotent (second run)");
  } catch (e) {
    fail("seed.sql is idempotent (second run)", e);
  }

  const counts = (
    await client.query(`
      select
        (select count(*) from public.shipping_zones) as zones,
        (select count(*) from public.brands) as brands,
        (select count(*) from public.products) as products,
        (select count(*) from public.product_variants) as variants,
        (select count(*) from public.promotions) as promotions
    `)
  ).rows[0];
  console.log("  seed counts:", JSON.stringify(counts));
  if (Number(counts.zones) === 27) ok("27 governorates seeded");
  else fail("27 governorates seeded", counts.zones);

  // --- Arabic normalization + search ---------------------------------------
  const norm = (
    await client.query(`select public.normalize_search('مُرَطِّب') as n`)
  ).rows[0].n;
  if (norm === "مرطب") ok("normalize_search strips tashkeel");
  else fail("normalize_search strips tashkeel", JSON.stringify(norm));

  for (const [q, expectBrand] of [
    ["cosrex", "COSRX"],
    ["كوزركس", "COSRX"],
    ["انوا", "Anua"],
    ["poula choice", "Paula's Choice"],
  ]) {
    const r = (await client.query(`select public.search_catalog($1) as r`, [q]))
      .rows[0].r;
    const brands = (r.brands ?? []).map((b) => b.name_en);
    if (brands.includes(expectBrand)) ok(`search '${q}' finds ${expectBrand}`);
    else fail(`search '${q}' finds ${expectBrand}`, JSON.stringify(brands));
  }
  const prodSearch = (
    await client.query(`select public.search_catalog('snail essence') as r`)
  ).rows[0].r;
  if ((prodSearch.products ?? []).length > 0) ok("search finds products");
  else fail("search finds products", JSON.stringify(prodSearch));

  // --- Effective pricing (promotion applies) --------------------------------
  const toner = (
    await client.query(`
      select pv.id, pv.price_egp, public.effective_unit_price(pv.id) as eff
      from public.product_variants pv
      join public.products p on p.id = pv.product_id
      where p.slug = 'anua-heartleaf-77-soothing-toner' and pv.is_default
    `)
  ).rows[0];
  const expected = Math.round(toner.price_egp * 0.85);
  if (Number(toner.eff) === expected)
    ok(`toner promo applied server-side (${toner.price_egp} → ${toner.eff})`);
  else fail("toner promo applied server-side", `${toner.eff} != ${expected}`);

  // --- create_order: totals computed server-side, stock decremented ---------
  const zone = (
    await client.query(
      `select id, fee_egp from public.shipping_zones where slug = 'cairo'`,
    )
  ).rows[0];
  const stockBefore = (
    await client.query(
      `select stock_qty from public.product_variants where id = $1`,
      [toner.id],
    )
  ).rows[0].stock_qty;

  const orderRes = (
    await client.query(`select public.create_order($1::jsonb) as r`, [
      JSON.stringify({
        customer_name: "Test Customer",
        phone: "01012398333",
        is_whatsapp: true,
        governorate_id: zone.id,
        area: "Nasr City",
        address: "Building 12, Floor 3, Apt 5, beside the pharmacy",
        payment_method: "instapay",
        items: [{ variant_id: toner.id, quantity: 2 }],
      }),
    ])
  ).rows[0].r;

  // 2 × 849 = 1,698 crosses the LE 1,500 free-shipping threshold → shipping 0.
  const expectedTotal = expected * 2;
  if (
    orderRes.total_egp === expectedTotal &&
    orderRes.shipping_fee_egp === 0 &&
    orderRes.subtotal_egp === expectedTotal
  )
    ok(`create_order computes totals server-side (${orderRes.total_egp})`);
  else
    fail(
      "create_order computes totals server-side",
      `${JSON.stringify(orderRes)} != subtotal/total ${expectedTotal}`,
    );

  const stockAfter = (
    await client.query(
      `select stock_qty from public.product_variants where id = $1`,
      [toner.id],
    )
  ).rows[0].stock_qty;
  if (stockAfter === stockBefore - 2) ok("stock decremented on order");
  else fail("stock decremented on order", `${stockBefore} → ${stockAfter}`);

  // Free shipping over threshold
  const bigOrder = (
    await client.query(`select public.create_order($1::jsonb) as r`, [
      JSON.stringify({
        customer_name: "Big Spender",
        phone: "01112345678",
        governorate_id: zone.id,
        address: "Some long address in Cairo, near the club",
        payment_method: "cod",
        items: [{ variant_id: toner.id, quantity: 3 }],
      }),
    ])
  ).rows[0].r;
  if (bigOrder.shipping_fee_egp === 0 && bigOrder.cod_fee_egp === 20)
    ok("free shipping over LE 1,500 + COD fee applied");
  else
    fail(
      "free shipping over LE 1,500 + COD fee applied",
      JSON.stringify(bigOrder),
    );

  // Tampered totals are impossible by construction; invalid input rejected:
  await expectError(
    client,
    "create_order rejects bad phone",
    `select public.create_order($1::jsonb)`,
    [
      JSON.stringify({
        customer_name: "X Y",
        phone: "12345",
        governorate_id: zone.id,
        address: "somewhere long enough",
        payment_method: "cod",
        items: [{ variant_id: toner.id, quantity: 1 }],
      }),
    ],
  );
  const lowStock = (
    await client.query(
      `select id, stock_qty from public.product_variants where stock_qty between 1 and 19 order by stock_qty limit 1`,
    )
  ).rows[0];
  await expectError(
    client,
    "create_order rejects oversell",
    `select public.create_order($1::jsonb)`,
    [
      JSON.stringify({
        customer_name: "X Y",
        phone: "01012398333",
        governorate_id: zone.id,
        address: "somewhere long enough",
        payment_method: "cod",
        items: [{ variant_id: lowStock.id, quantity: lowStock.stock_qty + 1 }],
      }),
    ],
  );

  // --- get_order_by_token + submit_payment_proof ----------------------------
  const fetched = (
    await client.query(`select public.get_order_by_token($1::uuid) as r`, [
      orderRes.access_token,
    ])
  ).rows[0].r;
  if (
    fetched?.order_number === orderRes.order_number &&
    fetched.items.length === 1
  )
    ok("get_order_by_token returns the order with items");
  else
    fail(
      "get_order_by_token returns the order with items",
      JSON.stringify(fetched),
    );

  await client.query(`select public.submit_payment_proof($1::uuid, $2, $3)`, [
    orderRes.access_token,
    `${orderRes.access_token}/receipt.webp`,
    "REF-123",
  ]);
  const pstat = (
    await client.query(
      `select payment_status from public.orders where order_number = $1`,
      [orderRes.order_number],
    )
  ).rows[0].payment_status;
  if (pstat === "proof_submitted")
    ok("submit_payment_proof transitions payment status");
  else fail("submit_payment_proof transitions payment status", pstat);

  await expectError(
    client,
    "proof with wrong path prefix rejected",
    `select public.submit_payment_proof($1::uuid, $2, null)`,
    [bigOrder.access_token, "somewhere-else/receipt.webp"],
  );

  // --- State machine in the DB ----------------------------------------------
  await expectError(
    client,
    "instapay cannot confirm before verification (DB-level)",
    `update public.orders set fulfillment_status = 'confirmed' where order_number = $1`,
    [orderRes.order_number],
  );
  await client.query(
    `update public.orders set payment_status = 'verified' where order_number = $1`,
    [orderRes.order_number],
  );
  await client.query(
    `update public.orders set fulfillment_status = 'confirmed' where order_number = $1`,
    [orderRes.order_number],
  );
  ok("verify → confirm works");
  await expectError(
    client,
    "illegal jump confirmed → delivered rejected",
    `update public.orders set fulfillment_status = 'delivered' where order_number = $1`,
    [orderRes.order_number],
  );
  const events = (
    await client.query(
      `select count(*)::int as c from public.order_events oe join public.orders o on o.id = oe.order_id where o.order_number = $1`,
      [orderRes.order_number],
    )
  ).rows[0].c;
  if (events >= 3) ok(`audit trail written (${events} events)`);
  else fail("audit trail written", events);

  // Restock on cancel
  const cancelStockBefore = (
    await client.query(
      `select stock_qty from public.product_variants where id = $1`,
      [toner.id],
    )
  ).rows[0].stock_qty;
  await client.query(
    `update public.orders set fulfillment_status = 'cancelled' where order_number = $1`,
    [bigOrder.order_number],
  );
  const cancelStockAfter = (
    await client.query(
      `select stock_qty from public.product_variants where id = $1`,
      [toner.id],
    )
  ).rows[0].stock_qty;
  if (cancelStockAfter === cancelStockBefore + 3)
    ok("cancellation restocks items");
  else
    fail(
      "cancellation restocks items",
      `${cancelStockBefore} → ${cancelStockAfter}`,
    );

  // --- RLS: anon sees nothing in orders/proofs; catalog only active ---------
  await client.query(`set role anon`);
  const anonOrders = (
    await client.query(`select count(*)::int as c from public.orders`)
  ).rows[0].c;
  if (anonOrders === 0) ok("RLS: anon cannot read any orders");
  else fail("RLS: anon cannot read any orders", anonOrders);
  const anonProofs = (
    await client.query(`select count(*)::int as c from public.payment_proofs`)
  ).rows[0].c;
  if (anonProofs === 0) ok("RLS: anon cannot read payment proofs");
  else fail("RLS: anon cannot read payment proofs", anonProofs);
  const anonProducts = (
    await client.query(`select count(*)::int as c from public.products`)
  ).rows[0].c;
  if (Number(anonProducts) === Number(counts.products))
    ok("RLS: anon reads active catalog");
  else fail("RLS: anon reads active catalog", anonProducts);
  // RLS on UPDATE filters rows silently — assert zero rows affected.
  const anonUpdate = await client.query(
    `update public.products set name_en = 'hacked' where true returning id`,
  );
  if (anonUpdate.rowCount === 0) ok("RLS: anon update touches zero rows");
  else fail("RLS: anon update touches zero rows", anonUpdate.rowCount);
  await client.query(`reset role`);

  await client.end();
  console.log(
    failures === 0 ? "\nALL CHECKS PASSED" : `\n${failures} CHECK(S) FAILED`,
  );
} finally {
  try {
    await epg.stop();
  } catch {}
}
process.exit(failures === 0 ? 0 : 1);

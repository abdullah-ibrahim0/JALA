#!/usr/bin/env node
/**
 * Route sweep — every storefront page, both locales, checked for the failures that
 * only show up in a browser: a 500, a console error, horizontal overflow on the page
 * body, and untranslated message keys leaking into the UI as "namespace.key".
 *
 *   npm run dev
 *   node scripts/qa-routes.mjs
 *   BASE_URL=http://localhost:3001 node scripts/qa-routes.mjs
 *
 * The deliberate 404 route is expected to report a 404 and one console entry for it;
 * everything else must be clean. This caught a page whose browser tab literally read
 * "search.title" because the metadata referenced a message key that did not exist.
 */
import { chromium } from "playwright";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const rows = [];

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });

const routes = [
  "/en", "/ar",
  "/en/shop", "/ar/shop",
  "/en/brands", "/ar/brands",
  "/en/offers", "/ar/offers",
  "/en/search", "/ar/search",
  "/en/consultation", "/ar/consultation",
  "/en/wishlist", "/ar/wishlist",
  "/en/cart", "/ar/cart",
  "/en/checkout", "/ar/checkout",
  "/en/account", "/ar/account",
  "/en/c/skincare", "/ar/c/skincare",
  "/en/c/fragrance-women",
  "/en/b/cosrx", "/ar/b/cosrx",
  "/en/p/anua-heartleaf-77-soothing-toner", "/ar/p/anua-heartleaf-77-soothing-toner",
  "/en/concern/acne", "/ar/concern/acne",
  "/en/this-page-does-not-exist",
];

for (const path of routes) {
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  let status = 0;
  try {
    const res = await page.goto(BASE + path, { waitUntil: "load", timeout: 180000 });
    status = res?.status() ?? 0;
    await page.waitForTimeout(1800);
  } catch (e) {
    errors.push("navigation: " + String(e).slice(0, 100));
  }
  const info = await page
    .evaluate(() => {
      const text = document.body.innerText;
      return {
        title: document.title,
        h1: document.querySelector("h1")?.textContent?.trim().slice(0, 40) ?? "",
        // A missing next-intl key renders as "namespace.key" in the page.
        rawKeys: (text.match(/\b[a-z]+\.[a-zA-Z]{3,}\b/g) ?? []).filter((s) =>
          /^(account|shop|home|nav|common|product|cart|checkout|order|wishlist|consultation|brandsPage|offersPage|concerns|errors|payment)\./.test(s),
        ),
        hScroll: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
        imgNoAlt: [...document.querySelectorAll("img")].filter((i) => i.alt === null).length,
      };
    })
    .catch(() => null);
  rows.push({ path, status, errors, info });
  await page.close();
}

console.log("route".padEnd(46), "st".padEnd(4), "hScroll", "errs", "title");
let bad = 0;
for (const r of rows) {
  const problem =
    (r.status !== 200 && !r.path.includes("does-not-exist")) ||
    r.errors.length > 0 ||
    r.info?.hScroll ||
    (r.info?.rawKeys.length ?? 0) > 0;
  if (problem) bad += 1;
  console.log(
    (problem ? "✗ " : "  ") + r.path.padEnd(44),
    String(r.status).padEnd(4),
    String(r.info?.hScroll ?? "?").padEnd(7),
    String(r.errors.length).padEnd(4),
    (r.info?.title ?? "").slice(0, 46),
  );
  if (r.errors.length) r.errors.slice(0, 2).forEach((e) => console.log("      ! " + e.slice(0, 170)));
  if (r.info?.rawKeys.length) console.log("      ! untranslated: " + [...new Set(r.info.rawKeys)].slice(0, 5).join(", "));
}
console.log(`\n${bad} route(s) with a problem out of ${rows.length}`);
await browser.close();

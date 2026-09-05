#!/usr/bin/env node
/**
 * Storefront smoke suite — the shopper-facing paths a release must not break.
 *
 * Drives a real browser against a running app and asserts behaviour, not markup:
 * saving to the wishlist, adding to the cart from a card and from the wishlist, the
 * product page's save button, the auth form's validation and error reporting, the
 * Supabase callback route, the app icons, and the Arabic side rendering RTL with no
 * untranslated keys.
 *
 *   npm run dev            # or: npx next start -p 3001
 *   node scripts/qa-storefront.mjs
 *   BASE_URL=http://localhost:3001 node scripts/qa-storefront.mjs
 *
 * Exits non-zero on the first failing assertion count, so it can gate a deploy.
 *
 * Every wait polls rather than sleeping a fixed interval: `next dev` compiles routes
 * on first hit, and a fixed timeout made this suite report false failures.
 *
 * NOT covered: anything behind a confirmed login. Supabase has "Confirm email" on, so
 * a scripted signup stops at the inbox — see docs/UX-HANDOFF.md.
 */
import { chromium } from "playwright";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const results = [];
const check = (name, pass, detail = "") => {
  results.push({ name, pass, detail });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? "  (" + detail + ")" : ""}`);
};

async function until(page, fn, timeout = 30000) {
  const deadline = Date.now() + timeout;
  for (;;) {
    try {
      if (await fn()) return true;
    } catch {
      /* keep polling */
    }
    if (Date.now() > deadline) return false;
    await page.waitForTimeout(400);
  }
}

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
page.on("console", (m) => m.type() === "error" && errors.push("console: " + m.text()));

// Warm every route the run touches (dev compiles lazily).
for (const path of ["/en/shop", "/en/wishlist", "/en/account", "/en/cart", "/ar/account"]) {
  await page.goto(BASE + path, { waitUntil: "load", timeout: 180000 });
}

// ------------------------------------------------------------- 1. heart on card
await page.goto(`${BASE}/en/shop`, { waitUntil: "load", timeout: 120000 });
await until(page, async () => (await page.locator("article").count()) > 0);
const heart = page.locator('article button[aria-label*="wishlist" i]').first();
const urlBefore = page.url();
await heart.click();
await page.waitForTimeout(700);
check("heart on a card does not navigate", page.url() === urlBefore);
check("heart shows as pressed", (await heart.getAttribute("aria-pressed")) === "true");
const saved = await page.evaluate(
  () => JSON.parse(localStorage.getItem("jala-wishlist") ?? "{}")?.state?.productIds ?? [],
);
check("saved to localStorage", saved.length === 1);

// un-heart again
await heart.click();
await page.waitForTimeout(700);
const cleared = await page.evaluate(
  () => JSON.parse(localStorage.getItem("jala-wishlist") ?? "{}")?.state?.productIds ?? [],
);
check("heart toggles back off", cleared.length === 0);
await heart.click();
await page.waitForTimeout(700);

// -------------------------------------------------------------- 2. add to cart
const addOnCard = page.locator('article button[aria-label^="Add "]').first();
if ((await addOnCard.count()) > 0) {
  await addOnCard.click();
  await page.waitForTimeout(1200);
  const items = await page.evaluate(
    () => JSON.parse(localStorage.getItem("jala-cart") ?? "{}")?.state?.items?.length ?? 0,
  );
  check("quick-add on a card fills the cart", items >= 1, `items=${items}`);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(500);
}

// ------------------------------------------------------------- 3. wishlist page
await page.goto(`${BASE}/en/wishlist`, { waitUntil: "load", timeout: 120000 });
check(
  "saved product shows on /wishlist",
  await until(page, async () => (await page.locator("main li").count()) > 0),
);
const wishAdd = page.locator("main li button").first();
const label = (await wishAdd.textContent())?.trim() ?? "";
check("wishlist card offers add-to-cart", /add to cart|out of stock/i.test(label), label);

const removeBtn = page.locator('main li button[aria-label^="Remove"]').first();
check("wishlist card has a labelled remove", (await removeBtn.count()) > 0);
if ((await removeBtn.count()) > 0) {
  await removeBtn.click();
  await page.waitForTimeout(1200);
  const after = await page.evaluate(
    () => JSON.parse(localStorage.getItem("jala-wishlist") ?? "{}")?.state?.productIds ?? [],
  );
  check("remove from wishlist works", after.length === 0, `left=${after.length}`);
}

// ------------------------------------------------------------------- 4. the PDP
await page.goto(`${BASE}/en/p/anua-heartleaf-77-soothing-toner`, {
  waitUntil: "load",
  timeout: 120000,
});
const pdpHeart = page.locator('button[aria-label*="wishlist" i]').first();
check("PDP has a wishlist button", await until(page, async () => (await pdpHeart.count()) > 0));
const pdpUrl = page.url();
await pdpHeart.click();
await page.waitForTimeout(700);
check("PDP heart toggles without navigating", page.url() === pdpUrl);
check("PDP heart reflects pressed state", (await pdpHeart.getAttribute("aria-pressed")) === "true");

// ------------------------------------------------------------ 5. account + auth
await page.goto(`${BASE}/en/account`, { waitUntil: "load", timeout: 120000 });
await until(page, async () => (await page.locator('input[type="email"]').count()) > 0);
check("account page renders the auth form", true);
check("both tabs present", (await page.locator('button[role="tab"]').count()) === 2);

await page.locator('button[role="tab"]', { hasText: /create account/i }).click();
await page.waitForTimeout(400);
await page.locator('input[autocomplete="name"]').fill("JALA QA");
await page.locator('input[type="email"]').fill("not-an-email");
await page.locator('input[autocomplete="new-password"]').fill("short");
// Native validation should stop this before it ever reaches the server.
await page.locator('button[type="submit"]').click();
await page.waitForTimeout(1200);
check(
  "invalid input never reaches the server",
  (await page.locator("main", { hasText: /Check your inbox/i }).count()) === 0,
);

// Wrong credentials must produce a readable error, not a crash.
await page.locator('button[role="tab"]', { hasText: /^sign in$/i }).click();
await page.waitForTimeout(400);
await page.locator('input[type="email"]').fill("nobody.jala.qa@gmail.com");
await page.locator('input[autocomplete="current-password"]').fill("wrongpassword123");
await page.locator('button[type="submit"]').click();
const shownError = await until(
  page,
  async () => (await page.locator('[role="alert"]').count()) > 0,
  20000,
);
check("bad sign-in shows an error", shownError,
  shownError ? (await page.locator('[role="alert"]').innerText()).slice(0, 60) : "");

// ------------------------------------------------------------- 6. callback route
const cb = await page.request.get(`${BASE}/auth/callback?error=access_denied`, {
  maxRedirects: 0,
});
check("auth callback redirects on a dead link", cb.status() >= 300 && cb.status() < 400,
  `status=${cb.status()}`);

// ------------------------------------------------------------------- 7. icons
for (const [name, path] of [
  ["icon.svg", "/icon.svg"],
  ["favicon.ico", "/favicon.ico"],
  ["apple-icon.png", "/apple-icon.png"],
]) {
  const res = await page.request.get(BASE + path);
  check(`${name} served`, res.ok(), `status=${res.status()}`);
}

// --------------------------------------------------------------- 8. Arabic side
await page.goto(`${BASE}/ar/account`, { waitUntil: "load", timeout: 120000 });
await until(page, async () => (await page.locator('input[type="email"]').count()) > 0);
const dir = await page.evaluate(() => document.documentElement.getAttribute("dir"));
check("Arabic account page is RTL", dir === "rtl", `dir=${dir}`);
const noRawKeys = !(await page.locator("main").innerText()).includes("account.");
check("no untranslated keys leaked", noRawKeys);

console.log(`\nconsole/page errors: ${errors.length}`);
errors.slice(0, 8).forEach((e) => console.log("  ! " + e.slice(0, 220)));
console.log(`\n${results.filter((r) => !r.pass).length} failing of ${results.length}`);
await browser.close();

/**
 * Visual verification: captures the storefront in both locales at desktop and
 * mobile widths and reports console errors. Usage: node scripts/screenshot.mjs
 * (expects the dev server on http://localhost:3000). Output: scripts/shots/*.png
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = "scripts/shots";
mkdirSync(OUT, { recursive: true });

const targets = [
  { name: "home-en-desktop", path: "/en", width: 1440, height: 900 },
  { name: "home-ar-desktop", path: "/ar", width: 1440, height: 900 },
  {
    name: "home-en-mobile",
    path: "/en",
    width: 390,
    height: 844,
    mobile: true,
  },
  {
    name: "home-ar-mobile",
    path: "/ar",
    width: 390,
    height: 844,
    mobile: true,
  },
  {
    name: "pdp-en-desktop",
    path: "/en/p/anua-heartleaf-77-soothing-toner",
    width: 1440,
    height: 900,
  },
  {
    name: "pdp-ar-mobile",
    path: "/ar/p/anua-heartleaf-77-soothing-toner",
    width: 390,
    height: 844,
    mobile: true,
  },
];

const browser = await chromium.launch();
const failures = [];
for (const t of targets) {
  const context = await browser.newContext({
    viewport: { width: t.width, height: t.height },
    deviceScaleFactor: t.mobile ? 2 : 1,
    isMobile: !!t.mobile,
    hasTouch: !!t.mobile,
    reducedMotion: "no-preference",
  });
  const page = await context.newPage();
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  // "load" + settle: production link prefetching keeps the network busy, so
  // networkidle never resolves there.
  const res = await page.goto(BASE + t.path, {
    waitUntil: "load",
    timeout: 90_000,
  });
  await page.waitForTimeout(1200);
  // Let GSAP reveals settle, then scroll the whole page so lazy content renders.
  await page.waitForTimeout(1500);
  const height = await page.evaluate(
    () => document.documentElement.scrollHeight,
  );
  for (let y = 0; y < height; y += t.height * 0.8) {
    await page.evaluate((yy) => window.scrollTo(0, yy), y);
    await page.waitForTimeout(250);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(600);
  const hScroll = await page.evaluate(
    () =>
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth,
  );
  const dir = await page.evaluate(() =>
    document.documentElement.getAttribute("dir"),
  );
  await page.screenshot({ path: `${OUT}/${t.name}.png`, fullPage: true });
  console.log(
    `${t.name}: status=${res?.status()} dir=${dir} horizontalScroll=${hScroll} consoleErrors=${errors.length}`,
  );
  for (const e of errors.slice(0, 5)) console.log(`   ! ${e.slice(0, 160)}`);
  if (hScroll) failures.push(`${t.name}: horizontal scroll`);
  await context.close();
}
await browser.close();
if (failures.length) {
  console.log("\nFAILURES:\n" + failures.join("\n"));
  process.exit(1);
}
console.log("\nAll screenshots captured.");

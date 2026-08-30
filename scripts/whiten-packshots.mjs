/**
 * Normalizes packshot backdrops to pure white so product cards don't show grey boxes.
 * Each public/products/<slug>/*.webp is a packshot centered on a white canvas; we find
 * the packshot's own bounding box, sample ITS corners for the backdrop color, and push
 * every pixel within `tolerance` of that color to white (soft ramp). Idempotent.
 * Usage: node scripts/whiten-packshots.mjs [--tolerance 26] [--dry-run]
 * If a running server holds a file open (Windows), a sibling "<n>w.webp" is written and
 * the shipped-image manifest is pointed at it.
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const args = process.argv.slice(2);
const tolIdx = args.indexOf("--tolerance");
const TOLERANCE = tolIdx >= 0 ? Number(args[tolIdx + 1]) : 42;
const DRY = args.includes("--dry-run");
const ROOT = "public/products";
const MANIFEST = "src/features/catalog/assets/product-images.json";

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (p.endsWith(".webp")) yield p;
  }
}

async function whiten(file) {
  const { data, info } = await sharp(file)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  const px = (x, y) => {
    const i = (y * width + x) * channels;
    return [data[i], data[i + 1], data[i + 2]];
  };
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      const [r, g, b] = px(x, y);
      if (r < 248 || g < 248 || b < 248) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return { file, skipped: "white", bg: [255, 255, 255] };
  const inset = 6;
  const corners = [
    px(minX + inset, minY + inset),
    px(maxX - inset, minY + inset),
    px(minX + inset, maxY - inset),
    px(maxX - inset, maxY - inset),
  ];
  const bg = corners
    .reduce((a, c) => [a[0] + c[0], a[1] + c[1], a[2] + c[2]], [0, 0, 0])
    .map((v) => Math.round(v / 4));
  const spread = Math.max(
    ...corners.map(
      (c) => Math.abs(c[0] - bg[0]) + Math.abs(c[1] - bg[1]) + Math.abs(c[2] - bg[2]),
    ),
  );
  if (spread > 24) return { file, skipped: "no-flat-backdrop", bg };
  const luma = 0.2126 * bg[0] + 0.7152 * bg[1] + 0.0722 * bg[2];
  if (luma < 190) return { file, skipped: "dark-bg", bg };
  if (bg.every((v) => v >= 254)) return { file, skipped: "white", bg };

  // Flood-fill ("magic wand") from the packshot's corners: only the CONNECTED backdrop is
  // whitened, so product pixels of a similar shade stay untouched. Soft ramp at the edge.
  const visited = new Uint8Array(width * height);
  const stack = [];
  const seed = (x, y) => {
    if (x >= 0 && y >= 0 && x < width && y < height) stack.push(y * width + x);
  };
  seed(minX + inset, minY + inset);
  seed(maxX - inset, minY + inset);
  seed(minX + inset, maxY - inset);
  seed(maxX - inset, maxY - inset);
  // Also seed the white canvas so the ramp meets it cleanly.
  seed(1, 1);
  let changed = 0;
  while (stack.length) {
    const idx = stack.pop();
    if (visited[idx]) continue;
    visited[idx] = 1;
    const i = idx * channels;
    const dBg =
      Math.abs(data[i] - bg[0]) +
      Math.abs(data[i + 1] - bg[1]) +
      Math.abs(data[i + 2] - bg[2]);
    const dWhite = 765 - (data[i] + data[i + 1] + data[i + 2]);
    if (dBg > TOLERANCE && dWhite > 12) continue; // product edge — stop here
    if (dBg <= TOLERANCE) {
      const k = Math.min(1, 1.15 - dBg / TOLERANCE);
      data[i] = Math.round(data[i] + (255 - data[i]) * k);
      data[i + 1] = Math.round(data[i + 1] + (255 - data[i + 1]) * k);
      data[i + 2] = Math.round(data[i + 2] + (255 - data[i + 2]) * k);
      changed++;
    }
    const x = idx % width;
    const y = (idx - x) / width;
    if (x > 0) stack.push(idx - 1);
    if (x < width - 1) stack.push(idx + 1);
    if (y > 0) stack.push(idx - width);
    if (y < height - 1) stack.push(idx + width);
  }
  let written = file;
  if (!DRY) {
    const out = await sharp(data, { raw: { width, height, channels } })
      .webp({ quality: 86 })
      .toBuffer();
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const tryWrite = async (target) => {
      for (let attempt = 0; attempt < 4; attempt++) {
        try {
          writeFileSync(target, out);
          return true;
        } catch {
          await sleep(300 * (attempt + 1)); // transient Windows locks (AV scan, server)
        }
      }
      return false;
    };
    if (!(await tryWrite(file))) {
      written = file.replace(/(\d+)\.webp$/, "$1w.webp");
      if (!(await tryWrite(written))) throw new Error(`cannot write ${written}`);
    }
  }
  return { file, written, bg, changedPct: Math.round((changed / (width * height)) * 100) };
}

const toWeb = (p) => "/" + p.slice("public".length + 1).split(String.fromCharCode(92)).join("/");
let n = 0;
const renames = {};
for (const file of walk(ROOT)) {
  let r;
  try {
    r = await whiten(file);
  } catch (error) {
    console.log(`fail  ${file} (${error instanceof Error ? error.message : error})`);
    n++;
    continue;
  }
  n++;
  if (r.written && r.written !== r.file) renames[r.file] = r.written;
  console.log(
    r.skipped
      ? `skip  ${file} (${r.skipped}, bg ${r.bg.join(",")})`
      : `white ${file} (bg ${r.bg.join(",")} -> ${r.changedPct}% px${r.written !== r.file ? ", sibling" : ""})`,
  );
}
console.log(`${n} files ${DRY ? "analyzed" : "processed"}`);
if (Object.keys(renames).length) {
  const manifest = JSON.parse(readFileSync(MANIFEST, "utf8"));
  for (const entries of Object.values(manifest)) {
    for (const e of entries) {
      for (const [from, to] of Object.entries(renames)) {
        if (e.path === toWeb(from)) e.path = toWeb(to);
      }
    }
  }
  writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + "\n");
  console.log(`manifest updated for ${Object.keys(renames).length} sibling file(s)`);
}

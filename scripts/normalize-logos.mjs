#!/usr/bin/env node
/**
 * normalize-logos.mjs — turn raw brand logo files into uniform storefront assets.
 *
 *   node scripts/normalize-logos.mjs [--in public/brands/_raw] [--out public/brands] [--json]
 *
 * For every file in the input directory (file name = brand slug):
 *   - Rasters (png/jpg/jpeg/webp/gif/avif/tif): trim transparent or white margins, fit the mark into a
 *     400x200 box with 24 px padding (contain; never upscale beyond 2x), center it on a fully transparent
 *     400x200 canvas and export <out>/<slug>.webp at quality 90.
 *   - SVGs: copied byte-for-byte to <out>/<slug>.svg. Logos are never recolored or reshaped
 *     (trademark integrity); the same rule applies to rasters.
 *   - A raster with a solid, non-white background baked in is kept as-is (no trim) and flagged
 *     `background: "solid"` so the manifest can record it.
 *
 * Prints one summary line per file and, with --json, a JSON array of results on stdout.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const CANVAS = { width: 400, height: 200 };
const PADDING = 24;
const MAX_UPSCALE = 2;
const WEBP_QUALITY = 90;
const TRIM_THRESHOLD = 12; // 0-255 colour distance still treated as "margin"
const RASTER_EXT = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".gif",
  ".avif",
  ".tif",
  ".tiff",
]);

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const args = parseArgs(process.argv.slice(2));
const inDir = path.resolve(repoRoot, args.in ?? "public/brands/_raw");
const outDir = path.resolve(repoRoot, args.out ?? "public/brands");

const results = [];
let failures = 0;

await fs.mkdir(outDir, { recursive: true });
const entries = (await fs.readdir(inDir, { withFileTypes: true }))
  .filter((e) => e.isFile())
  .map((e) => e.name)
  .sort();

if (entries.length === 0) {
  console.error(`No files found in ${inDir}`);
  process.exit(1);
}

for (const name of entries) {
  const ext = path.extname(name).toLowerCase();
  const slug = path.basename(name, ext);
  const src = path.join(inDir, name);
  try {
    if (ext === ".svg") {
      results.push(await copySvg(src, slug));
    } else if (RASTER_EXT.has(ext)) {
      results.push(await normalizeRaster(src, slug));
    } else {
      results.push({
        slug,
        source: name,
        status: "skipped",
        reason: `unsupported extension ${ext}`,
      });
    }
  } catch (err) {
    failures++;
    results.push({ slug, source: name, status: "error", reason: err.message });
  }
}

for (const r of results) {
  if (r.status === "ok" && r.format === "svg") {
    const vb = r.viewBox ? `, viewBox ${r.viewBox}` : "";
    console.log(
      `${r.slug.padEnd(20)} svg   copied verbatim (${r.bytes} B${vb}) -> ${r.output}`,
    );
  } else if (r.status === "ok") {
    console.log(
      `${r.slug.padEnd(20)} webp  ${r.sourceSize} -> trimmed ${r.trimmedSize} -> placed ${r.placedSize} ` +
        `(scale ${r.scale}x, bg ${r.background}) -> ${r.output}`,
    );
  } else {
    console.log(`${r.slug.padEnd(20)} ${r.status.toUpperCase()}: ${r.reason}`);
  }
}
if (args.json) console.log(JSON.stringify(results, null, 2));
process.exit(failures ? 1 : 0);

// ---------------------------------------------------------------------------

async function copySvg(src, slug) {
  const buf = await fs.readFile(src);
  const head = buf
    .subarray(0, 512)
    .toString("utf8")
    .replace(/^﻿/, "")
    .trimStart();
  if (!/^(<\?xml|<svg|<!DOCTYPE svg)/i.test(head))
    throw new Error("file does not start like an SVG document");
  const output = path.join(outDir, `${slug}.svg`);
  await fs.writeFile(output, buf); // verbatim copy: no optimisation, no recolouring
  const viewBox = head.match(/viewBox="([^"]+)"/i)?.[1];
  return {
    slug,
    source: path.basename(src),
    status: "ok",
    format: "svg",
    bytes: buf.length,
    viewBox,
    output: rel(output),
  };
}

async function normalizeRaster(src, slug) {
  const meta = await sharp(src, { animated: false }).metadata();
  if (!meta.width || !meta.height)
    throw new Error("could not read raster dimensions");

  // Work in sRGB with an alpha channel so every code path sees 4 channels.
  const rgba = await sharp(src)
    .toColourspace("srgb")
    .ensureAlpha()
    .png()
    .toBuffer();
  const background = await classifyBackground(rgba, meta.width, meta.height);

  // 1. Trim margins. Alpha-only trim for transparent art (colour noise under alpha=0 must not matter),
  //    colour trim for opaque art on white, and no trim at all when a solid background is part of the art.
  let trimmed = rgba;
  let tw = meta.width;
  let th = meta.height;
  if (background !== "solid") {
    try {
      const region = await trimRegion(rgba, background);
      if (region) {
        trimmed = await sharp(rgba).extract(region).png().toBuffer();
        tw = region.width;
        th = region.height;
      }
    } catch {
      // fully empty or otherwise untrimmable image: keep it untrimmed
    }
  }

  // 2. Fit into the padded box, never upscaling beyond MAX_UPSCALE.
  const boxW = CANVAS.width - 2 * PADDING;
  const boxH = CANVAS.height - 2 * PADDING;
  const scale = Math.min(boxW / tw, boxH / th, MAX_UPSCALE);
  const pw = Math.max(1, Math.round(tw * scale));
  const ph = Math.max(1, Math.round(th * scale));
  const placed = await sharp(trimmed)
    .resize(pw, ph, { fit: "fill", kernel: "lanczos3" })
    .png()
    .toBuffer();

  // 3. Center on a transparent canvas and export.
  const left = Math.round((CANVAS.width - pw) / 2);
  const top = Math.round((CANVAS.height - ph) / 2);
  const output = path.join(outDir, `${slug}.webp`);
  await sharp({
    create: {
      ...CANVAS,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([{ input: placed, left, top }])
    .webp({ quality: WEBP_QUALITY, alphaQuality: 100, effort: 6 })
    .toFile(output);

  return {
    slug,
    source: path.basename(src),
    status: "ok",
    format: "webp",
    sourceSize: `${meta.width}x${meta.height}`,
    trimmedSize: `${tw}x${th}`,
    placedSize: `${pw}x${ph}`,
    scale: Number(scale.toFixed(3)),
    upscaled: scale > 1,
    background,
    output: rel(output),
  };
}

/** 'transparent' | 'white' | 'solid', judged from the four corner pixels. */
async function classifyBackground(rgbaPng, width, height) {
  const { data, info } = await sharp(rgbaPng)
    .raw()
    .toBuffer({ resolveWithObject: true });
  const corners = [
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1],
  ].map(([x, y]) => {
    const i = (y * info.width + x) * info.channels;
    return { r: data[i], g: data[i + 1], b: data[i + 2], a: data[i + 3] };
  });
  if (corners.some((c) => c.a < 250)) return "transparent";
  if (corners.every((c) => c.r >= 243 && c.g >= 243 && c.b >= 243))
    return "white";
  return "solid";
}

/** Bounding box of the non-margin content, or null when nothing would be trimmed. */
async function trimRegion(rgbaPng, background) {
  const pipeline =
    background === "transparent"
      ? sharp(rgbaPng).extractChannel(3) // alpha only
      : sharp(rgbaPng).flatten({ background: "#ffffff" });
  const { info } = await pipeline
    .trim({ threshold: TRIM_THRESHOLD })
    .toBuffer({ resolveWithObject: true });
  if (!info.width || !info.height) return null;
  return {
    left: -(info.trimOffsetLeft ?? 0),
    top: -(info.trimOffsetTop ?? 0),
    width: info.width,
    height: info.height,
  };
}

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--json") out.json = true;
    else if (a === "--in") out.in = argv[++i];
    else if (a === "--out") out.out = argv[++i];
    else if (a.startsWith("--in=")) out.in = a.slice(5);
    else if (a.startsWith("--out=")) out.out = a.slice(6);
    else if (a === "-h" || a === "--help") {
      console.log(
        "usage: node scripts/normalize-logos.mjs [--in <dir>] [--out <dir>] [--json]",
      );
      process.exit(0);
    }
  }
  return out;
}

function rel(p) {
  return path.relative(repoRoot, p).split(path.sep).join("/");
}

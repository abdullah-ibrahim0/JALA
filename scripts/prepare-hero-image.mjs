#!/usr/bin/env node
/**
 * Hero image exporter (sharp).
 *
 * From one high-resolution photograph produce the renditions the storefront
 * hero uses:
 *   <out>/<name>.webp         desktop - max 2400 px wide, aspect preserved, WebP q85
 *   <out>/<name>-mobile.webp  mobile  - 1080x1350 (4:5) portrait crop, WebP q85
 *
 * The mobile crop is centred on --focus (relative x,y in 0..1, e.g. 0.55,0.4
 * for a face slightly right of centre and above the middle). Without --focus,
 * the sharp "attention" strategy crops towards the region with the most detail
 * and skin tones, which is normally the face.
 *
 * Usage
 *   node scripts/prepare-hero-image.mjs --in public/hero/skin.jpg [--out public/hero] [--name skin] [--focus 0.5,0.4]
 */
import { mkdir } from "node:fs/promises";
import { basename, dirname, extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const DESKTOP_MAX_WIDTH = 2400;
export const MOBILE = { width: 1080, height: 1350 };
export const WEBP_QUALITY = 85;

const rel = (p) => relative(ROOT, p).replaceAll("\\", "/") || p;
const clamp = (n, min, max) => Math.min(Math.max(n, min), max);

function parseArgs(argv) {
  const opts = { input: null, out: null, name: null, focus: null };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const value = () => {
      const v = argv[i + 1];
      if (v === undefined || v.startsWith("--")) {
        throw new Error(`${arg} needs a value`);
      }
      i += 1;
      return v;
    };
    if (arg === "--in") opts.input = resolve(value());
    else if (arg === "--out") opts.out = resolve(value());
    else if (arg === "--name") opts.name = value();
    else if (arg === "--focus") {
      const parts = value().split(",").map(Number);
      const valid = parts.length === 2 && parts.every((n) => n >= 0 && n <= 1);
      if (!valid) throw new Error("--focus expects x,y with both in 0..1");
      opts.focus = parts;
    } else if (arg === "--help" || arg === "-h") {
      console.log(
        "Usage: node scripts/prepare-hero-image.mjs --in <image> [--out <dir>] [--name <base>] [--focus x,y]",
      );
      process.exit(0);
    } else throw new Error(`Unknown argument: ${arg}`);
  }
  if (!opts.input) throw new Error("--in <image> is required");
  opts.out ??= dirname(opts.input);
  opts.name ??= basename(opts.input, extname(opts.input));
  return opts;
}

/** Largest 4:5 region of a width x height image centred on the relative focus point. */
export function portraitRegion(width, height, [fx, fy]) {
  const aspect = MOBILE.width / MOBILE.height;
  let w = Math.min(width, Math.floor(height * aspect));
  let h = Math.floor(w / aspect);
  if (h > height) {
    h = height;
    w = Math.floor(h * aspect);
  }
  return {
    left: clamp(Math.round(fx * width - w / 2), 0, width - w),
    top: clamp(Math.round(fy * height - h / 2), 0, height - h),
    width: w,
    height: h,
  };
}

export async function exportHero(input, { out, name, focus = null }) {
  const meta = await sharp(input).metadata();
  const width = meta.autoOrient?.width ?? meta.width;
  const height = meta.autoOrient?.height ?? meta.height;
  await mkdir(out, { recursive: true });

  const desktopPath = join(out, `${name}.webp`);
  const desktop = await sharp(input)
    .rotate()
    .resize({ width: DESKTOP_MAX_WIDTH, withoutEnlargement: true })
    .webp({ quality: WEBP_QUALITY })
    .toFile(desktopPath);

  const mobilePath = join(out, `${name}-mobile.webp`);
  const mobileSource = sharp(input).rotate();
  const mobile = await (
    focus
      ? mobileSource
          .extract(portraitRegion(width, height, focus))
          .resize(MOBILE.width, MOBILE.height, { fit: "fill" })
      : mobileSource.resize(MOBILE.width, MOBILE.height, {
          fit: "cover",
          position: sharp.strategy.attention,
        })
  )
    .webp({ quality: WEBP_QUALITY })
    .toFile(mobilePath);

  const summary = (path, info) => ({
    path,
    width: info.width,
    height: info.height,
    bytes: info.size,
  });
  return {
    source: { width, height },
    desktop: summary(desktopPath, desktop),
    mobile: summary(mobilePath, mobile),
  };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const r = await exportHero(opts.input, opts);
  console.log(
    `source   ${rel(opts.input)}  ${r.source.width}x${r.source.height}`,
  );
  for (const key of ["desktop", "mobile"]) {
    const o = r[key];
    console.log(
      `${key.padEnd(8)} ${rel(o.path)}  ${o.width}x${o.height}  ${(o.bytes / 1024).toFixed(0)} KB`,
    );
  }
}

const isDirectRun =
  process.argv[1] !== undefined &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}

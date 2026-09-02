#!/usr/bin/env node
/**
 * Product packshot normalizer (sharp).
 *
 * Turns raw brand packshots into catalog-ready 4:5 WebP images that share one
 * silhouette and one white background, so every product card renders alike.
 *
 * Input naming inside the raw directory (default public/products/_raw):
 *   <slug>.<ext>             -> <out>/<slug>/1.webp
 *   <slug>__<variant>.<ext>  -> <out>/<slug>/<variant>.webp
 *                               e.g. tirtir-mask-fit-red-cushion__17c.png -> 17c.webp
 * The double underscore separates the product slug from the variant slug
 * because product slugs themselves contain hyphens.
 *
 * Pipeline per image: auto-orient (EXIF) -> optional border trim -> scale to
 * fit inside 1200x1500 without enlarging beyond 1.5x -> flatten transparency
 * onto white -> centre on a 1200x1500 white canvas -> WebP quality 85.
 *
 * Usage
 *   node scripts/normalize-product-images.mjs                 process the raw directory
 *   node scripts/normalize-product-images.mjs --trim --clean  trim borders, delete raw dir on success
 *   node scripts/normalize-product-images.mjs --file in.png --to public/products/<slug>/1.webp
 *
 * Options
 *   --raw <dir>    raw input directory                default: public/products/_raw
 *   --out <dir>    output root                        default: public/products
 *   --trim         trim a white or transparent border before fitting (images on a
 *                  grey/coloured backdrop are left untrimmed on purpose)
 *   --margin <f>   inset kept around every image as a fraction of the canvas size
 *                  (default 0.08; applied only when --trim is on, so trimmed
 *                  products and untrimmed backdrop shots share the same inset)
 *   --clean        delete the raw directory after a run with zero failures
 *   --dry-run      print the plan, write nothing
 */
import { mkdir, readdir, rm } from "node:fs/promises";
import { dirname, extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const CANVAS = { width: 1200, height: 1500 };
export const MAX_UPSCALE = 1.5;
export const WEBP_QUALITY = 85;
const WHITE = { r: 255, g: 255, b: 255, alpha: 1 };
// JPEG noise on a white studio background stays within a few levels; keep the
// threshold low so faint shading on white packaging still counts as product.
const TRIM_THRESHOLD = 10;
const IMAGE_EXTENSIONS = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".avif",
  ".gif",
  ".tif",
  ".tiff",
]);
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const rel = (p) => relative(ROOT, p).replaceAll("\\", "/") || p;

function usage(code) {
  console.log(
    [
      "Usage:",
      "  node scripts/normalize-product-images.mjs [--raw <dir>] [--out <dir>] [--trim] [--margin <f>] [--clean] [--dry-run]",
      "  node scripts/normalize-product-images.mjs --file <image> --to <output.webp> [--trim] [--margin <f>]",
    ].join("\n"),
  );
  process.exit(code);
}

function parseArgs(argv) {
  const opts = {
    raw: join(ROOT, "public", "products", "_raw"),
    out: join(ROOT, "public", "products"),
    trim: false,
    margin: 0.08,
    clean: false,
    dryRun: false,
    file: null,
    to: null,
  };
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
    if (arg === "--raw") opts.raw = resolve(value());
    else if (arg === "--out") opts.out = resolve(value());
    else if (arg === "--trim") opts.trim = true;
    else if (arg === "--margin") opts.margin = Number(value());
    else if (arg === "--clean") opts.clean = true;
    else if (arg === "--dry-run") opts.dryRun = true;
    else if (arg === "--file") opts.file = resolve(value());
    else if (arg === "--to") opts.to = resolve(value());
    else if (arg === "--help" || arg === "-h") usage(0);
    else throw new Error(`Unknown argument: ${arg}`);
  }
  if (!(opts.margin >= 0 && opts.margin < 0.5)) {
    throw new Error("--margin must be within [0, 0.5)");
  }
  if (Boolean(opts.file) !== Boolean(opts.to)) {
    throw new Error("--file and --to must be used together");
  }
  return opts;
}

/**
 * Trimming only makes sense when the border is white or transparent: a grey or
 * coloured studio backdrop would survive the trim as a tight box around the
 * product, which looks worse on the white canvas than the untrimmed image.
 */
async function hasWhiteOrTransparentBorder(png) {
  const { data } = await sharp(png)
    .ensureAlpha()
    .extract({ left: 0, top: 0, width: 1, height: 1 })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const [r, g, b, a] = data;
  return a < 16 || (r >= 245 && g >= 245 && b >= 245);
}

/**
 * Decode + auto-orient (+ optionally trim) the source into lossless PNG bytes
 * so the fit maths below works on the exact pixels that will be placed.
 */
async function prepare(input, trim) {
  const base = await sharp(input, { animated: false })
    .rotate()
    .png()
    .toBuffer({ resolveWithObject: true });
  const original = { width: base.info.width, height: base.info.height };
  if (trim && (await hasWhiteOrTransparentBorder(base.data))) {
    try {
      const t = await sharp(base.data)
        .trim({ threshold: TRIM_THRESHOLD })
        .png()
        .toBuffer({ resolveWithObject: true });
      if (t.info.width >= 8 && t.info.height >= 8) {
        return {
          data: t.data,
          width: t.info.width,
          height: t.info.height,
          original,
          trimmed: true,
        };
      }
    } catch {
      // Uniform image or nothing to trim: fall through to the untrimmed pixels.
    }
  }
  return { data: base.data, ...original, original, trimmed: false };
}

/**
 * Normalize one packshot onto the white 4:5 canvas.
 * @returns {Promise<{source: string, scale: number, placed: string}>}
 */
export async function normalizePackshot(
  input,
  output,
  { trim = false, margin = 0.08, dryRun = false } = {},
) {
  const src = await prepare(input, trim);
  const m = trim ? margin : 0;
  const box = {
    width: Math.round(CANVAS.width * (1 - 2 * m)),
    height: Math.round(CANVAS.height * (1 - 2 * m)),
  };
  const scale = Math.min(
    box.width / src.width,
    box.height / src.height,
    MAX_UPSCALE,
  );
  const width = Math.max(1, Math.round(src.width * scale));
  const height = Math.max(1, Math.round(src.height * scale));
  const left = Math.floor((CANVAS.width - width) / 2);
  const top = Math.floor((CANVAS.height - height) / 2);

  if (!dryRun) {
    await mkdir(dirname(output), { recursive: true });
    await sharp(src.data)
      .resize(width, height, { fit: "fill", kernel: sharp.kernel.lanczos3 })
      .flatten({ background: WHITE })
      .extend({
        top,
        bottom: CANVAS.height - height - top,
        left,
        right: CANVAS.width - width - left,
        background: WHITE,
      })
      .webp({ quality: WEBP_QUALITY })
      .toFile(output);
  }

  const trimmedNote = src.trimmed
    ? ` trimmed to ${src.width}x${src.height}`
    : "";
  return {
    source: `${src.original.width}x${src.original.height}${trimmedNote}`,
    scale: Number(scale.toFixed(3)),
    placed: `${width}x${height}`,
  };
}

/** Same pipeline as normalizePackshot, but returns WebP bytes for direct Storage upload. */
export async function normalizePackshotBuffer(
  input,
  { trim = false, margin = 0.08 } = {},
) {
  const src = await prepare(input, trim);
  const m = trim ? margin : 0;
  const box = {
    width: Math.round(CANVAS.width * (1 - 2 * m)),
    height: Math.round(CANVAS.height * (1 - 2 * m)),
  };
  const scale = Math.min(
    box.width / src.width,
    box.height / src.height,
    MAX_UPSCALE,
  );
  const width = Math.max(1, Math.round(src.width * scale));
  const height = Math.max(1, Math.round(src.height * scale));
  const left = Math.floor((CANVAS.width - width) / 2);
  const top = Math.floor((CANVAS.height - height) / 2);

  const data = await sharp(src.data)
    .resize(width, height, { fit: "fill", kernel: sharp.kernel.lanczos3 })
    .flatten({ background: WHITE })
    .extend({
      top,
      bottom: CANVAS.height - height - top,
      left,
      right: CANVAS.width - width - left,
      background: WHITE,
    })
    .webp({ quality: WEBP_QUALITY })
    .toBuffer();

  return { data, width: CANVAS.width, height: CANVAS.height };
}

async function planRawDir(rawDir, outDir) {
  let entries;
  try {
    entries = await readdir(rawDir, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") {
      throw new Error(`Raw directory not found: ${rel(rawDir)}`);
    }
    throw error;
  }
  const jobs = [];
  const skipped = [];
  const files = entries
    .filter((e) => e.isFile())
    .sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of files) {
    const ext = extname(entry.name).toLowerCase();
    if (!IMAGE_EXTENSIONS.has(ext)) {
      skipped.push(`${entry.name} (not an image extension)`);
      continue;
    }
    const stem = entry.name.slice(0, -ext.length);
    const [slug, variant, ...rest] = stem.split("__");
    const validVariant = variant === undefined || SLUG.test(variant);
    if (rest.length > 0 || !SLUG.test(slug) || !validVariant) {
      skipped.push(
        `${entry.name} (expected <slug>.<ext> or <slug>__<variant>.<ext>)`,
      );
      continue;
    }
    jobs.push({
      input: join(rawDir, entry.name),
      output: join(outDir, slug, `${variant ?? "1"}.webp`),
    });
  }
  return { jobs, skipped };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const { jobs, skipped } = opts.file
    ? { jobs: [{ input: opts.file, output: opts.to }], skipped: [] }
    : await planRawDir(opts.raw, opts.out);
  for (const s of skipped) console.warn(`skip  ${s}`);
  if (jobs.length === 0) {
    console.error("Nothing to do.");
    process.exitCode = 1;
    return;
  }

  let failures = 0;
  for (const job of jobs) {
    try {
      const r = await normalizePackshot(job.input, job.output, opts);
      const verb = opts.dryRun ? "plan" : "ok  ";
      console.log(
        `${verb}  ${rel(job.input)} -> ${rel(job.output)}  [${r.source}, x${r.scale} -> ${r.placed} on ${CANVAS.width}x${CANVAS.height}]`,
      );
    } catch (error) {
      failures += 1;
      console.error(`FAIL  ${rel(job.input)}: ${error.message}`);
    }
  }

  const dry = opts.dryRun ? " (dry run)" : "";
  const skip = skipped.length ? `, ${skipped.length} skipped` : "";
  console.log(
    `\n${jobs.length - failures}/${jobs.length} images normalized${dry}${skip}.`,
  );
  if (failures > 0) {
    process.exitCode = 1;
  } else if (opts.clean && !opts.dryRun && !opts.file) {
    await rm(opts.raw, { recursive: true, force: true });
    console.log(`Removed ${rel(opts.raw)}.`);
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

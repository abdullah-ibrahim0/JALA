#!/usr/bin/env node
/**
 * Lifestyle / editorial photo preparer (sharp).
 *
 * Turns full-resolution campaign photos (Pexels / Unsplash originals) into the
 * two WebP renditions the storefront uses for category and editorial tiles:
 *
 *   <out>/<name>.webp      1200 x 1500  (4:5 portrait tile)
 *   <out>/<name>-sq.webp   1000 x 1000  (square tile)
 *
 * Both are "cover" crops. The attention strategy of sharp picks the crop window
 * (it weights skin tones and high-contrast regions, so it lands on faces and
 * hands); use --focus to pin a specific image when the automatic crop misses.
 *
 * Input naming inside the raw directory (default public/lifestyle/_raw):
 *   <name>.<ext>   -> <out>/<name>.webp + <out>/<name>-sq.webp
 * Names are kebab-case slugs (e.g. cat-cleanser.jpeg). The "-sq" suffix is
 * reserved for the square rendition, so a raw file may not end in "-sq".
 *
 * Pipeline per image: auto-orient (EXIF) -> reject anything under 2500 px on
 * the long side (the tiles need real resolution, not upscaled thumbnails) ->
 * attention crop to 4:5 and 1:1 -> WebP quality 82 (metadata stripped, sRGB).
 *
 * Provenance (photographer, source page, license) is NOT derived here; it is
 * recorded by hand in src/features/catalog/assets/lifestyle-images.json.
 *
 * Usage
 *   node scripts/prepare-lifestyle-images.mjs                      process the raw directory
 *   node scripts/prepare-lifestyle-images.mjs --clean --contact    delete raws on success, build _contact.jpg
 *   node scripts/prepare-lifestyle-images.mjs --file in.jpg --name cat-mask
 *   node scripts/prepare-lifestyle-images.mjs --contact-only       rebuild the contact sheet from existing -sq tiles
 *
 * Options
 *   --raw <dir>          raw input directory        default: public/lifestyle/_raw
 *   --out <dir>          output directory           default: public/lifestyle
 *   --focus <n>=<pos>    crop position override for one image, repeatable
 *                        (pos: attention | entropy | centre | north | south | east | west ...)
 *   --allow-small        accept originals under 2500 px on the long side (warns instead of failing)
 *   --clean              delete the raw directory after a run with zero failures
 *   --contact            after exporting, tile every <name>-sq.webp into <out>/_contact.jpg
 *   --contact-only       only build the contact sheet (no export)
 *   --dry-run            print the plan, write nothing
 */
import { mkdir, readdir, rm } from "node:fs/promises";
import { basename, dirname, extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const PORTRAIT = { width: 1200, height: 1500 };
export const SQUARE = { width: 1000, height: 1000 };
export const WEBP_QUALITY = 82;
export const MIN_LONG_SIDE = 2500;
const CONTACT = { tile: 400, cols: 3, quality: 85, gap: 4, background: "#fff" };
const IMAGE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".avif", ".tif", ".tiff"]);
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const POSITIONS = new Set([
  "attention",
  "entropy",
  "centre",
  "center",
  "north",
  "northeast",
  "east",
  "southeast",
  "south",
  "southwest",
  "west",
  "northwest",
  "top",
  "right top",
  "right",
  "right bottom",
  "bottom",
  "left bottom",
  "left",
  "left top",
]);

const rel = (p) => relative(ROOT, p).replaceAll("\\", "/") || p;

function usage(code) {
  console.log(
    [
      "Usage:",
      "  node scripts/prepare-lifestyle-images.mjs [--raw <dir>] [--out <dir>] [--focus <name>=<pos>]... [--allow-small] [--clean] [--contact] [--dry-run]",
      "  node scripts/prepare-lifestyle-images.mjs --file <image> --name <slug> [--out <dir>] [--focus <name>=<pos>]",
      "  node scripts/prepare-lifestyle-images.mjs --contact-only [--out <dir>]",
    ].join("\n"),
  );
  process.exit(code);
}

function parseArgs(argv) {
  const opts = {
    raw: join(ROOT, "public", "lifestyle", "_raw"),
    out: join(ROOT, "public", "lifestyle"),
    focus: new Map(),
    allowSmall: false,
    clean: false,
    contact: false,
    contactOnly: false,
    dryRun: false,
    file: null,
    name: null,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const next = () => {
      const value = argv[++i];
      if (value === undefined) usage(1);
      return value;
    };
    switch (arg) {
      case "--raw":
        opts.raw = resolve(ROOT, next());
        break;
      case "--out":
        opts.out = resolve(ROOT, next());
        break;
      case "--focus": {
        const [name, position] = next().split("=");
        if (!name || !position || !POSITIONS.has(position)) {
          console.error(
            `Bad --focus value; expected <name>=<position>, position one of: ${[...POSITIONS].join(", ")}`,
          );
          process.exit(1);
        }
        opts.focus.set(name, position);
        break;
      }
      case "--allow-small":
        opts.allowSmall = true;
        break;
      case "--clean":
        opts.clean = true;
        break;
      case "--contact":
        opts.contact = true;
        break;
      case "--contact-only":
        opts.contactOnly = true;
        break;
      case "--dry-run":
        opts.dryRun = true;
        break;
      case "--file":
        opts.file = resolve(ROOT, next());
        break;
      case "--name":
        opts.name = next();
        break;
      case "-h":
      case "--help":
        usage(0);
        break;
      default:
        console.error(`Unknown argument: ${arg}`);
        usage(1);
    }
  }
  if ((opts.file && !opts.name) || (!opts.file && opts.name)) {
    console.error("--file and --name must be used together");
    usage(1);
  }
  return opts;
}

function cropPosition(name, focus) {
  const wanted = focus.get(name) ?? "attention";
  if (wanted === "attention") return sharp.strategy.attention;
  if (wanted === "entropy") return sharp.strategy.entropy;
  return wanted;
}

/**
 * Export one raw photo to the portrait and square renditions.
 * Resolves to { name, source, width, height, outputs }; rejects on any problem.
 */
export async function prepareImage(
  file,
  name,
  { out, focus = new Map(), allowSmall = false, dryRun = false },
) {
  if (!SLUG.test(name)) throw new Error(`"${name}" is not a kebab-case slug`);
  if (name.endsWith("-sq")) throw new Error(`"${name}" ends in the reserved "-sq" suffix`);

  const meta = await sharp(file).metadata();
  // EXIF orientation 5-8 swap the axes; report the dimensions as displayed.
  const swap = (meta.orientation ?? 1) >= 5;
  const width = swap ? meta.height : meta.width;
  const height = swap ? meta.width : meta.height;
  if (!width || !height) throw new Error("could not read image dimensions");
  const longSide = Math.max(width, height);
  if (longSide < MIN_LONG_SIDE) {
    const msg = `${width}x${height} is under ${MIN_LONG_SIDE} px on the long side`;
    if (!allowSmall) throw new Error(msg);
    console.warn(`  warn: ${msg} (accepted because of --allow-small)`);
  }

  const position = cropPosition(name, focus);
  const outputs = [
    { path: join(out, `${name}.webp`), size: PORTRAIT },
    { path: join(out, `${name}-sq.webp`), size: SQUARE },
  ];
  if (!dryRun) {
    await mkdir(out, { recursive: true });
    for (const { path, size } of outputs) {
      await sharp(file)
        .rotate()
        .resize(size.width, size.height, { fit: "cover", position })
        .webp({ quality: WEBP_QUALITY, effort: 5 })
        .toFile(path);
    }
  }
  return { name, source: file, width, height, outputs: outputs.map((o) => o.path) };
}

/** Tile every <name>-sq.webp in `out` into <out>/_contact.jpg (3 columns, labelled). */
export async function buildContactSheet(out, { dryRun = false } = {}) {
  const files = (await readdir(out))
    .filter((f) => f.endsWith("-sq.webp"))
    .sort((a, b) => a.localeCompare(b, "en"));
  if (files.length === 0) throw new Error(`no *-sq.webp tiles found in ${rel(out)}`);
  const { tile, cols, gap, background, quality } = CONTACT;
  const rows = Math.ceil(files.length / cols);
  const width = cols * tile + (cols - 1) * gap;
  const height = rows * tile + (rows - 1) * gap;
  const target = join(out, "_contact.jpg");
  if (dryRun) return { target, files, width, height };

  const composites = [];
  for (const [i, f] of files.entries()) {
    const name = f.replace(/-sq\.webp$/, "");
    const image = await sharp(join(out, f)).resize(tile, tile, { fit: "cover" }).toBuffer();
    const label = Buffer.from(
      `<svg width="${tile}" height="${tile}" xmlns="http://www.w3.org/2000/svg">` +
        `<rect x="0" y="${tile - 34}" width="${tile}" height="34" fill="rgba(42,21,32,0.62)"/>` +
        `<text x="12" y="${tile - 11}" font-family="Arial, Helvetica, sans-serif" font-size="20" fill="#fff">${name}</text>` +
        `</svg>`,
    );
    const labelled = await sharp(image).composite([{ input: label }]).toBuffer();
    composites.push({
      input: labelled,
      left: (i % cols) * (tile + gap),
      top: Math.floor(i / cols) * (tile + gap),
    });
  }
  await sharp({ create: { width, height, channels: 3, background } })
    .composite(composites)
    .jpeg({ quality })
    .toFile(target);
  return { target, files, width, height };
}

async function listRaw(raw) {
  let entries;
  try {
    entries = await readdir(raw, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
  return entries
    .filter((e) => e.isFile() && IMAGE_EXTENSIONS.has(extname(e.name).toLowerCase()))
    .map((e) => ({ file: join(raw, e.name), name: basename(e.name, extname(e.name)) }))
    .sort((a, b) => a.name.localeCompare(b.name, "en"));
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));

  if (opts.contactOnly) {
    const sheet = await buildContactSheet(opts.out, { dryRun: opts.dryRun });
    console.log(
      `${opts.dryRun ? "would write" : "wrote"} ${rel(sheet.target)} (${sheet.files.length} tiles, ${sheet.width}x${sheet.height})`,
    );
    return;
  }

  const jobs = opts.file ? [{ file: opts.file, name: opts.name }] : await listRaw(opts.raw);
  if (jobs.length === 0) {
    console.error(`No images found in ${rel(opts.raw)} (expected <name>.jpg|jpeg|png|webp|avif|tif)`);
    process.exit(1);
  }

  let failures = 0;
  for (const job of jobs) {
    try {
      const result = await prepareImage(job.file, job.name, opts);
      const pos = opts.focus.get(job.name) ?? "attention";
      console.log(
        `${opts.dryRun ? "plan" : "ok  "} ${job.name.padEnd(18)} ${String(result.width).padStart(5)}x${String(result.height).padEnd(5)} crop=${pos.padEnd(9)} -> ${result.outputs.map(rel).join(", ")}`,
      );
    } catch (error) {
      failures++;
      console.error(`FAIL ${job.name.padEnd(18)} ${rel(job.file)}: ${error.message}`);
    }
  }

  if (opts.contact && !opts.dryRun && failures === 0) {
    const sheet = await buildContactSheet(opts.out);
    console.log(`wrote ${rel(sheet.target)} (${sheet.files.length} tiles, ${sheet.width}x${sheet.height})`);
  }

  if (opts.clean && !opts.file) {
    if (failures > 0 || opts.dryRun) {
      console.log(
        `skip clean: ${failures} failure(s)${opts.dryRun ? ", dry run" : ""}; raw directory kept at ${rel(opts.raw)}`,
      );
    } else {
      await rm(opts.raw, { recursive: true, force: true });
      console.log(`removed ${rel(opts.raw)}`);
    }
  }

  console.log(`${jobs.length - failures}/${jobs.length} image(s) exported${failures ? `, ${failures} failed` : ""}`);
  if (failures > 0) process.exit(1);
}

const isDirectRun = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}

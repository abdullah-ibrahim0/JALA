#!/usr/bin/env node
/**
 * Renders the app icons from the one source of truth, src/app/icon.svg.
 *
 *   node scripts/make-icons.mjs
 *
 * Produces:
 *   src/app/apple-icon.png   180x180, opaque (iOS composites no transparency)
 *   src/app/favicon.ico      32x32 + 16x16, PNG-compressed inside an ICO container
 *
 * Next's file conventions pick these up automatically — icon.svg is what modern
 * browsers use, the other two exist for iOS home screens and for anything that still
 * asks for /favicon.ico by name.
 *
 * sharp has no ICO encoder, so the container is assembled by hand below. An ICO is a
 * 6-byte header, one 16-byte directory entry per image, then the image payloads; since
 * Vista, those payloads may be PNG rather than BMP, which is what this writes.
 */
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { repoRoot } from "./lib/load-env.mjs";

const SOURCE = join(repoRoot, "src/app/icon.svg");
const APPLE = join(repoRoot, "src/app/apple-icon.png");
const FAVICON = join(repoRoot, "src/app/favicon.ico");

const svg = await readFile(SOURCE);

const png = (size) =>
  sharp(svg, { density: 384 }).resize(size, size).png({ compressionLevel: 9 }).toBuffer();

await writeFile(APPLE, await png(180));

/** ICO container around already-encoded PNGs. */
function buildIco(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // 1 = icon
  header.writeUInt16LE(images.length, 4);

  let offset = 6 + images.length * 16;
  const entries = [];
  for (const { size, data } of images) {
    const entry = Buffer.alloc(16);
    // 256 is encoded as 0; every size here is smaller, but keep the rule honest.
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt8(0, 2); // palette colours
    entry.writeUInt8(0, 3); // reserved
    entry.writeUInt16LE(1, 4); // colour planes
    entry.writeUInt16LE(32, 6); // bits per pixel
    entry.writeUInt32LE(data.length, 8);
    entry.writeUInt32LE(offset, 12);
    entries.push(entry);
    offset += data.length;
  }
  return Buffer.concat([
    header,
    ...entries,
    ...images.map((image) => image.data),
  ]);
}

const sizes = [32, 16];
const images = await Promise.all(
  sizes.map(async (size) => ({ size, data: await png(size) })),
);
await writeFile(FAVICON, buildIco(images));

console.log(`apple-icon.png  180x180`);
console.log(`favicon.ico     ${sizes.join(" + ")}`);

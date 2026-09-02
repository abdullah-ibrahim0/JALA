#!/usr/bin/env node
/**
 * Merge staged packshot runs into src/features/catalog/assets/product-images.json.
 *
 * scripts/source-packshots.mjs writes one staging file per brand so several sourcing
 * runs can work in parallel without racing on the shared manifest. This folds them in,
 * one writer, once.
 *
 * APPENDS ONLY. Existing keys are never rewritten — the original hand-made entries and
 * every previously shipped photo are authoritative (CURSOR-BRIEF §2).
 *
 *   node scripts/merge-packshots.mjs [--dry-run] [--keep]
 *
 *   --keep   leave the staging files in place (default: delete merged ones)
 */
import { existsSync } from "node:fs";
import { readdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { repoRoot } from "./lib/load-env.mjs";

const MANIFEST_PATH = join(
  repoRoot,
  "src/features/catalog/assets/product-images.json",
);
const STAGING_DIR = join(repoRoot, "scripts/data/packshot-staging");
const PRODUCTS_DIR = join(repoRoot, "public/products");

const DRY_RUN = process.argv.includes("--dry-run");
const KEEP = process.argv.includes("--keep");

async function main() {
  if (!existsSync(STAGING_DIR)) {
    console.log("No staging directory — nothing to merge.");
    return;
  }
  const files = (await readdir(STAGING_DIR)).filter((f) => f.endsWith(".json"));
  if (files.length === 0) {
    console.log("No staged runs — nothing to merge.");
    return;
  }

  const manifest = JSON.parse(await readFile(MANIFEST_PATH, "utf8"));
  const before = Object.keys(manifest).length;
  let added = 0;
  let alreadyPresent = 0;
  let missingFile = 0;
  const merged = [];

  for (const file of files.sort()) {
    const run = JSON.parse(await readFile(join(STAGING_DIR, file), "utf8"));
    let brandAdded = 0;
    for (const entry of run.matched ?? []) {
      if (!entry.path) continue; // a --dry-run record, nothing on disk
      if (manifest[entry.slug]) {
        alreadyPresent += 1;
        continue;
      }
      if (!existsSync(join(PRODUCTS_DIR, entry.slug, "1.webp"))) {
        missingFile += 1;
        console.warn(`  ! ${entry.slug}: staged but no file on disk — skipped`);
        continue;
      }
      manifest[entry.slug] = [
        {
          path: entry.path,
          variantLabel: null,
          sourceUrl: entry.sourceUrl,
          sourcePage: entry.sourcePage,
          retrievedAt: entry.retrievedAt,
          status: entry.status ?? "ok",
          notes: entry.notes,
        },
      ];
      added += 1;
      brandAdded += 1;
    }
    console.log(
      `${run.brand ?? file}: +${brandAdded} (${run.skipped?.length ?? 0} skipped at source)`,
    );
    if (brandAdded > 0 || (run.matched ?? []).length > 0) merged.push(file);
  }

  console.log(
    `\n${before} -> ${before + added} entries  (+${added}; ${alreadyPresent} already present, ${missingFile} missing on disk)`,
  );

  if (DRY_RUN) {
    console.log("Dry run — manifest unchanged.");
    return;
  }
  if (added === 0) {
    console.log("Nothing new to write.");
    return;
  }

  // Sorted so the file diffs cleanly run after run.
  const sorted = Object.fromEntries(
    Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b)),
  );
  await writeFile(MANIFEST_PATH, JSON.stringify(sorted, null, 2) + "\n");
  console.log(`Wrote ${MANIFEST_PATH}`);

  if (!KEEP) {
    for (const file of merged) await rm(join(STAGING_DIR, file));
    console.log(`Cleared ${merged.length} staged run(s).`);
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});

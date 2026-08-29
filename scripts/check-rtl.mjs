#!/usr/bin/env node
/**
 * RTL gate (BRIEF §13.3): fails the build when physical direction utilities appear in
 * source. Logical properties (ms-/me-/ps-/pe-/start-/end-/text-start/…) are the only
 * allowed direction-aware styling.
 *
 * A line may opt out with an inline `rtl-exempt: <reason>` comment — every exemption
 * must name its reason and is expected to be listed in docs/DECISIONS.md.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname.replace(
  /^\/([A-Za-z]:)/,
  "$1",
);
const SRC = join(ROOT, "src");

const TSX_PATTERNS = [
  {
    re: /(?<![\w-])(?:ml|mr|pl|pr)-(?:\d|px|auto|\[)/,
    hint: "use ms-/me-/ps-/pe-",
  },
  {
    re: /(?<![\w-])-?(?:left|right)-(?:\d|px|auto|full|\[)/,
    hint: "use start-/end-",
  },
  {
    re: /(?<![\w-])text-(?:left|right)(?![\w-])/,
    hint: "use text-start/text-end",
  },
  {
    re: /(?<![\w-])rounded-(?:l|r|tl|tr|bl|br)(?:-|(?=\s|"|'|`))/,
    hint: "use rounded-s/e/ss/se/es/ee",
  },
  {
    re: /(?<![\w-])border-(?:l|r)(?:-|(?=\s|"|'|`))/,
    hint: "use border-s/border-e",
  },
];

const CSS_PATTERNS = [
  {
    re: /(?:margin|padding)-(?:left|right)\s*:/,
    hint: "use margin-inline-start/-end, padding-inline-start/-end",
  },
  { re: /text-align\s*:\s*(?:left|right)/, hint: "use text-align: start/end" },
];

const violations = [];

function walk(dir) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const stats = statSync(full);
    if (stats.isDirectory()) {
      walk(full);
    } else if (/\.(tsx?|css)$/.test(entry) && !/\.test\./.test(entry)) {
      check(full);
    }
  }
}

function check(file) {
  const patterns = file.endsWith(".css") ? CSS_PATTERNS : TSX_PATTERNS;
  const lines = readFileSync(file, "utf8").split("\n");
  lines.forEach((line, i) => {
    // Exempt marker may sit on the flagged line or the line directly above it.
    if (line.includes("rtl-exempt:")) return;
    if (i > 0 && lines[i - 1].includes("rtl-exempt:")) return;
    for (const { re, hint } of patterns) {
      if (re.test(line)) {
        violations.push(
          `${relative(ROOT, file)}:${i + 1}  ${line.trim().slice(0, 100)}\n    → ${hint}`,
        );
      }
    }
  });
}

walk(SRC);

if (violations.length > 0) {
  console.error(
    `\nRTL gate failed — ${violations.length} physical direction utilit${violations.length === 1 ? "y" : "ies"} found:\n`,
  );
  for (const v of violations) console.error(`  ${v}\n`);
  console.error(
    "Use logical properties instead, or add `rtl-exempt: <reason>` and document it in docs/DECISIONS.md.\n",
  );
  process.exit(1);
}

console.log("RTL gate passed — no physical direction utilities in src/.");

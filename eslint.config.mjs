import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "scripts/**",
    ".claude/**",
  ]),
  {
    rules: {
      // BRIEF §14.5: no `any`, no unexplained ts-ignore.
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/ban-ts-comment": [
        "error",
        { "ts-ignore": "allow-with-description" },
      ],
    },
  },
  {
    // BRIEF §13.10: no hardcoded user-facing strings in JSX — every string goes
    // through next-intl. Attributes stay allowed (class names, hrefs, aria handled
    // by translators via props).
    files: ["src/app/**/*.tsx", "src/features/**/*.tsx"],
    rules: {
      "react/jsx-no-literals": [
        "error",
        {
          noStrings: true,
          ignoreProps: true,
          allowedStrings: [
            // Punctuation/symbols that are locale-neutral by nature:
            "•",
            "·",
            "—",
            "–",
            "/",
            "%",
            "+",
            "-",
            "(",
            ")",
            ":",
            "×",
          ],
        },
      ],
    },
  },
]);

export default eslintConfig;

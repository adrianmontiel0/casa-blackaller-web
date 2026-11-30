import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Images are served unoptimized as static assets and the static site's <img> markup is
      // kept as is (appearance_mode strict, RD-2).
      "@next/next/no-img-element": "off",
    },
  },
  {
    // R02-4: no literal UI text in components or pages; every string comes from src/i18n/*.json.
    // Only punctuation and separators that are not language may appear as JSX text.
    files: ["src/app/**/*.tsx", "src/components/**/*.tsx"],
    rules: {
      "react/jsx-no-literals": [
        "error",
        {
          noStrings: true,
          ignoreProps: true,
          allowedStrings: ["·", "—", "−", "+", "/", ",", ".", ":", " "],
        },
      ],
    },
  },
  globalIgnores([
    ".next/**",
    ".open-next/**",
    ".wrangler/**",
    "test-results/**",
    "playwright-report/**",
    "tests/visual/.static-6ae98cd/**",
    // Pipeline workspace (reviews, verdicts, captured outputs): not project source.
    ".architect-team/**",
    "next-env.d.ts",
  ]),
]);

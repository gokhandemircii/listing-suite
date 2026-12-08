import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Agent skill packages vendored into the repo by `npx skills add`. Their
    // JavaScript is not ours and not shipped; linting it only buries our own
    // findings under a few hundred of theirs.
    ".agents/**",
    ".claude/skills/**",
  ]),
]);

export default eslintConfig;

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
    "public/sw.js",
    "public/workbox-*.js",
    // Saídas geradas pelo Playwright (já no .gitignore).
    "test-results/**",
    "playwright-report/**",
    // Relatório HTML de `npm run test:coverage` (já no .gitignore).
    "coverage/**",
  ]),
]);

export default eslintConfig;

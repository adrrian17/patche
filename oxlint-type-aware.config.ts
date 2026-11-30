import { defineConfig } from "oxlint";

// Type-aware rules need the TypeScript program, and `options.typeAware` in vite.config.ts would also switch on
// every other type-aware rule in the Ultracite presets (about 460 findings, mostly strict-boolean-expressions and
// promise-function-async). This config runs apart from `vp check`, as `vp run check:type-aware`.
//
// typescript/no-unnecessary-condition is not enabled: it trusts the types, and here they hide real `undefined`s.
// Drizzle types `.get()` and `.returning().get()` without `undefined` (the `if (!row)` guards after them are
// needed), and apps/web does not enable `noUncheckedIndexedAccess`. About 40 guards would be reported as dead code.
// Turn it on once those two are typed honestly.
export default defineConfig({
  categories: { correctness: "off" },
  ignorePatterns: [
    "**/node_modules/**",
    "**/dist/**",
    "apps/web/src/routeTree.gen.ts",
    "packages/ui/**",
    "packages/db/src/migrations/**",
    ".agents/**",
    ".claude/**",
    ".audit/**",
  ],
  options: { typeAware: true },
  plugins: ["typescript"],
  rules: {
    "typescript/no-unnecessary-type-assertion": "error",
  },
});

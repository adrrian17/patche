import ultraciteFmt from "ultracite/oxfmt";
import antiSlop from "ultracite/oxlint/anti-slop";
import core from "ultracite/oxlint/core";
import drizzle from "ultracite/oxlint/drizzle";
import { jsPluginSettings, selectJsPlugins } from "ultracite/oxlint/js-plugins";
import playwright from "ultracite/oxlint/playwright";
import react from "ultracite/oxlint/react";
import tanstack from "ultracite/oxlint/tanstack";
import tanstackJsPlugins from "ultracite/oxlint/tanstack/js-plugins";
import vitest from "ultracite/oxlint/vitest";
import { defineConfig } from "vite-plus";

const jsPlugins = selectJsPlugins(["github", "sonarjs", "react-doctor"]);

// Not covered by Ultracite's shared ignores.
const extraIgnores = [
  "packages/ui/**",
  "packages/db/src/migrations/**",
  ".agents/skills/**",
  ".claude/skills/**",
  ".audit/**",
];

export default defineConfig({
  fmt: {
    ...ultraciteFmt,
    ignorePatterns: [...(ultraciteFmt.ignorePatterns ?? []), ...extraIgnores],
  },
  lint: {
    env: core.env ?? {},
    extends: [
      core,
      react,
      tanstack,
      drizzle,
      playwright,
      vitest,
      tanstackJsPlugins,
      antiSlop,
      jsPlugins,
    ],
    ignorePatterns: [...(core.ignorePatterns ?? []), ...extraIgnores],
    jsPlugins: jsPlugins.jsPlugins,
    options: {
      reportUnusedDisableDirectives: "error",
    },
    overrides: [
      {
        files: [
          "packages/auth/src/index.ts",
          "packages/db/src/index.ts",
          "packages/db/src/schema/index.ts",
        ],
        rules: {
          "oxc/no-barrel-file": "off",
          "sonarjs/no-wildcard-import": "off",
        },
      },
      {
        files: ["packages/db/src/schema/auth.ts"],
        rules: {
          "eslint/no-inline-comments": "off",
        },
      },
      {
        files: ["packages/db/src/schema/**/*.ts"],
        rules: {
          "sort-keys": "off",
        },
      },
      {
        files: ["apps/web/src/routes/**/*.{ts,tsx}"],
        rules: {
          "func-style": "off",
          "github/filenames-match-regex": "off",
          "sonarjs/function-name": "off",
        },
      },
      {
        // Playwright discovers `*.spec.ts` by default; the vitest suites use `*.test.ts`.
        files: ["apps/web/e2e/**/*.spec.ts"],
        plugins: ["vitest"],
        rules: {
          "vitest/consistent-test-filename": "off",
        },
      },
      {
        files: ["apps/web/src/components/**/*.{ts,tsx}"],
        rules: {
          "func-style": "off",
        },
      },
      {
        files: ["packages/infra/alchemy.run.ts"],
        rules: {
          "sonarjs/no-wildcard-import": "off",
        },
      },
      {
        files: ["packages/env/src/server.ts"],
        rules: {
          "typescript/triple-slash-reference": "off",
        },
      },
      {
        files: ["packages/env/env.d.ts"],
        rules: {
          "typescript/no-empty-interface": "off",
          "typescript/no-empty-object-type": "off",
        },
      },
    ],
    rules: {
      "func-style": ["error", "declaration"],
      "react/function-component-definition": [
        "error",
        {
          namedComponents: "function-declaration",
          unnamedComponents: "function-expression",
        },
      ],
    },
    settings: jsPluginSettings,
  },
  staged: {
    "*.{js,jsx,ts,tsx,json,jsonc,css,md}": "vp check --fix",
  },
  test: {
    include: ["packages/*/src/**/*.test.ts", "apps/web/src/**/*.test.ts"],
  },
});

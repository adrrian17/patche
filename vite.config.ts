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

const REACT_HOOK_FORM_BAN = {
  name: "react-hook-form",
  message: "Forms use TanStack Form (@tanstack/react-form).",
};

// The storefront and admin pages ship to the browser; the server packages and
// `*.server` helpers reach D1, R2, and Stripe secrets, so only the server
// functions in `src/functions` and the API routes may import them.
const CLIENT_BOUNDARY_PATTERNS = [
  {
    group: [
      "@patche/auth",
      "@patche/auth/**",
      "@patche/db",
      "@patche/db/**",
      "@patche/env/server",
      "@patche/payments",
      "@patche/payments/**",
      // The cart prices shipping with the same pure function as checkout.
      "!@patche/payments/shipping",
      "@patche/storage",
      "@patche/storage/**",
      "**/*.server",
    ],
    allowTypeImports: true,
    message:
      "Client code must not import server packages or `*.server` helpers. Call a server function from src/functions, or import types only.",
  },
];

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
    jsPlugins: [...jsPlugins.jsPlugins, "./oxlint-plugin-patche/index.ts"],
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
        // API routes are server handlers and may import the server packages.
        files: [
          "apps/web/src/routes/**/*.{ts,tsx}",
          "apps/web/src/components/**/*.{ts,tsx}",
        ],
        excludeFiles: ["apps/web/src/routes/api/**"],
        rules: {
          "no-restricted-imports": [
            "error",
            {
              paths: [REACT_HOOK_FORM_BAN],
              patterns: CLIENT_BOUNDARY_PATTERNS,
            },
          ],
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
      "no-restricted-imports": ["error", { paths: [REACT_HOOK_FORM_BAN] }],
      "patche/require-suppression-reason": "error",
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
  run: {
    tasks: {
      "knip:check:all": {
        cache: false,
        command: 'node -e ""',
        dependsOn: ["knip:check:files", "knip:check:exports"],
      },
    },
  },
  staged: {
    "*.{js,jsx,ts,tsx,json,jsonc,css,md}": "vp check --fix",
    // knip checks the whole repo, so it takes no file list.
    "{*.{js,jsx,ts,tsx,mjs,cjs,mts,cts},package.json,knip.jsonc}": () =>
      "vp run knip:check",
  },
  test: {
    include: ["packages/*/src/**/*.test.ts", "apps/web/src/**/*.test.ts"],
  },
});

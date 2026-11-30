# Linting, formatting, and unused code

Vite+ (`vp`) runs Oxlint and Oxfmt with the `lint` and `fmt` blocks of the root `vite.config.ts`. There is no other lint or format config. Lint reports each error with its rule name, so fix what it reports instead of reading the rule list.

## Commands

- `vp run check` runs `vp check` (format and lint) and then `vp run check:type-aware`.
- `vp check --fix` runs `vp check --fix`. A Claude Code hook in `.claude/settings.json` runs it after every edit.
- `vp run check:type-aware` runs the type-aware rules in `oxlint-type-aware.config.ts`. Today that is `typescript/no-unnecessary-type-assertion`. The file explains why it runs apart from `vp check` and why `typescript/no-unnecessary-condition` stays off.
- `vp run knip:check` runs the Knip file and dependency check and the export check, the same as the CI Unused code job. `vp run knip` runs one full report.
- The pre-commit hook (`.vite-hooks/pre-commit`) runs `vp staged`. The `staged` block of `vite.config.ts` runs `vp check --fix` on staged files and `vp run knip:check` when code, a `package.json`, or `knip.jsonc` is staged.

## Presets

`vite.config.ts` extends the Ultracite 8 presets `core`, `react`, `tanstack`, `drizzle`, `playwright`, `vitest`, and `anti-slop`, plus the `github`, `sonarjs`, and `react-doctor` JS plugins. It leaves out the `shadcn` preset, because that preset would flag hundreds of raw colors and inline styles in the storefront and the emails. Add a rule to the `rules` block. Turn a rule off for one path in `overrides`, with a comment that says why.

## Rules this project adds

- Every lint suppression ends with `-- reason` or sits under a comment that says why. `patche/require-suppression-reason`, in `oxlint-plugin-patche/`, enforces it, and `reportUnusedDisableDirectives` fails on a suppression that no longer suppresses anything.
- Client code (`apps/web/src/components` and the non-API routes) imports no server package (`@patche/db`, `@patche/auth`, `@patche/payments`, `@patche/storage`, `@patche/env/server`) and no `*.server` helper, except with `import type`. Reach them through `apps/web/src/functions`.
- Forms use TanStack Form. `no-restricted-imports` bans `react-hook-form`.

## Suppressions

Fix the code before you reach for a suppression. When a rule is wrong for one line, suppress that line and give the reason:

```ts
// oxlint-disable-next-line no-await-in-loop -- the loop stops at the first failure
```

Never add a suppression without a reason, and never widen one to a whole file to silence a new error. When you fix the code under an old suppression, delete the suppression.

## Knip

`knip.jsonc` lists the entry points that Knip cannot find by itself: TanStack route files, Nitro server plugins, E2E specs, scripts, and `alchemy.run.ts`. It also ignores the unresolved `./routeTree.gen` import, because that file is git-ignored and a fresh checkout does not have it. Before you add an `ignore` entry or an entry point, check whether the file or export is dead and delete it instead. Keep each new entry only with a comment that says why.

## Paths the checks skip

The checks ignore `packages/ui/**`, `packages/db/src/migrations/**`, the agent skill directories, and `.audit/**`. Review changes in those paths directly. `vp run check` does not validate them.

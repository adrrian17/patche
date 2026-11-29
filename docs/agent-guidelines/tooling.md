# Linting and formatting

Ultracite presets configure Oxlint and Oxfmt through the `lint` and `fmt` blocks in the root `vite.config.ts`, which Vite+ (`vp`) runs. Use the package scripts so commands stay pinned to the workspace configuration.

- Run `pnpm check` to report lint and formatting problems.
- Run `pnpm fix` to apply automatic fixes.
- `pnpm check` also runs `pnpm check:type-aware`, which applies `typescript/no-unnecessary-type-assertion` through `oxlint-type-aware.config.ts`.
- Run `pnpm knip` to find unused files, dependencies, and exports. `pnpm knip:check` is the CI form, and `knip.jsonc` lists the entry points that knip cannot discover itself. Keep an ignore only with a comment that says why.
- Pre-commit runs `vp staged`, configured in the `staged` block of `vite.config.ts`.

## Rules this project adds

- Every lint suppression ends with `-- reason` or sits under a comment that says why (`patche/require-suppression-reason`, in `oxlint-plugin-patche/`). Unused suppressions fail the check.
- Client code (`apps/web/src/components` and the non-API routes) imports no server package (`@patche/db`, `@patche/auth`, `@patche/payments`, `@patche/storage`, `@patche/env/server`) and no `*.server` helper, except `import type`. Reach them through `src/functions`.
- Forms use TanStack Form; `react-hook-form` is banned.

The configured checks ignore `packages/ui/**`, generated database migrations, and agent or Claude skill directories. Review changes in those paths directly rather than assuming `pnpm check` validates them.

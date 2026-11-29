# Linting and formatting

Ultracite presets configure Oxlint and Oxfmt through the `lint` and `fmt` blocks in the root `vite.config.ts`, which Vite+ (`vp`) runs. Use the package scripts so commands stay pinned to the workspace configuration.

- Run `pnpm check` to report lint and formatting problems.
- Run `pnpm fix` to apply automatic fixes.
- Pre-commit runs `vp staged`, configured in the `staged` block of `vite.config.ts`.

The configured checks ignore `packages/ui/**`, generated database migrations, and agent or Claude skill directories. Review changes in those paths directly rather than assuming `pnpm check` validates them.

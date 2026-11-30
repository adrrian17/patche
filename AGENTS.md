# Patche agent guide

Patche is an online stationery store for notebooks, calendars, planners, and related office goods, with payments built on Stripe.

## Stack

- TypeScript and React 19 on Node 24, with pnpm workspaces. `package.json` pins the versions (`engines.node`, `packageManager`), and the `catalog:` in `pnpm-workspace.yaml` pins shared dependencies.
- Vite+ (`vp`) runs the tasks, builds, tests, lint, and format. Lint, format, and pre-commit rules live in the root `vite.config.ts`. There is no ESLint, Prettier, Biome, or Turborepo config.
- TanStack Start and TanStack Router
- Drizzle ORM on Cloudflare D1
- Alchemy with Cloudflare Workers, D1, and R2
- Varlock validates environment values against the root `.env.schema`.

## Build approach

Tracer Bullet: prove the whole pipe with one thin working thread, then thicken one segment at a time.

## Commands

Run these from the repository root with `vp`, never `pnpm`. `vp run <script>` runs a `package.json` script. `vp dev`, `vp build`, `vp test`, and `vp check` are Vite+ built-ins that ignore those scripts, so `vp check` alone skips the type-aware rules. Install with `vp install`, add dependencies with `vp add`, and run binaries with `vp exec`.

- `vp run dev`: start the app on local D1, R2, and email at `http://localhost:3001`. It needs no secrets.
- `vp check --fix`: format and apply lint autofixes.
- `vp run check`: format, lint, and the type-aware lint rules.
- `vp run check-types`: type-check every workspace.
- `vp run knip:check`: find unused files, dependencies, and exports.
- `vp run test`: unit tests. `vp run test:integration`: Workers and D1 tests. `vp run test:e2e`: Playwright. E2E needs a Stripe test-mode key in `.env.local` ([Infrastructure](docs/agent-guidelines/infrastructure.md)).
- `vp run db:generate`: generate a migration after a schema change.
- Done means these pass, the same as CI: `vp run check && vp run check-types && vp run knip:check && vp run build && vp run test && vp run test:integration && vp run test:e2e`, and `vp run db:generate` leaves no change in `packages/db/src/migrations`.

The pre-commit hook (`.vite-hooks/pre-commit`) runs `vp staged`. CI reports one required check, `Check`, which fails unless every job passed.

## Never

- Never read, print, or commit values from `.env.local` or any other `.env*.local` file. Read `.env.schema` instead.
- Never run `vp run deploy`, `vp run destroy`, or `alchemy` unless asked. They change real Cloudflare resources.
- Never edit a committed migration or its `snapshot.json`. Add a new migration instead.
- Never add a lint suppression without a reason, and never bypass the pre-commit hook with `--no-verify`. Fix the cause.

## Generated files

Edit the source and rerun the command, never the output:

- `packages/db/src/migrations/*/`: from `packages/db/src/schema`, with `vp run db:generate`.
- `apps/web/src/routeTree.gen.ts`: from `apps/web/src/routes`, by the TanStack Router plugin on `vp run dev` or `vp run build`. It is git-ignored.

## Hit every surface

A change is done only when it reaches every surface it touches. Before you call work done, walk this list and say which entries applied.

- Drizzle schema in `packages/db/src/schema` and the migration from `vp run db:generate`.
- Server function in `apps/web/src/functions`, with the admin or authentication middleware from `apps/web/src/middleware`.
- Route in `apps/web/src/routes` with loading, empty, and error states.
- Both sides of the store: the admin page that manages the data and the storefront page that shows it.
- Stripe webhook handling stays idempotent: a repeated or out-of-order event changes nothing twice ([Stripe payments](docs/agent-guidelines/payments.md)).
- A new secret goes in `.env.schema`, `packages/infra/alchemy.run.ts`, the secret `env` blocks of `.github/workflows/ci.yml` and `.github/workflows/preview-cleanup.yml`, and both GitHub Environments.
- Docs, only where existing guidance became wrong.

## Rules and what enforces them

When the operator corrects a repeated mistake, fix it and add a row here. A rule already here with no enforcer is a repeat: enforce it in the same change. Drop a row once its mistake can no longer be written.

| Rule | Enforced by |
| --- | --- |
| Every lint suppression gives a reason, and unused suppressions fail. | `patche/require-suppression-reason` and `reportUnusedDisableDirectives` in `vite.config.ts` |
| Client code imports no server package or `*.server` helper, except types. | `no-restricted-imports` in `vite.config.ts` |
| Forms use TanStack Form, never `react-hook-form`. | `no-restricted-imports` in `vite.config.ts` |
| No unnecessary type assertions. | `vp run check:type-aware` (in `vp run check` and the CI Lint job) |
| Named components are function declarations, and so are named functions outside routes and components. | `react/function-component-definition` and `func-style` |
| No unused files, dependencies, or exports. | `vp run knip:check` (pre-commit and the CI Unused code job) |
| A schema change ships with its migration. | The CI Migrations up to date job |
| Only a verified Stripe webhook confirms payment, and totals are computed on the server. | Review only |
| Tests import from `vite-plus/test`, not `vitest`. | Review only |

## Commits and pull requests

- Write commit messages and pull request descriptions in Spanish, as `git log` shows.
- Write the pull request body with the sections of [.github/pull_request_template.md](.github/pull_request_template.md). `gh pr create --body` does not apply the template.
- Add a dependency that is already in the `catalog:` of `pnpm-workspace.yaml` as `catalog:`, not as a version.

## Read when relevant

- Read [Testing](docs/agent-guidelines/testing.md) before you write any code, because it decides when tests come first.
- Read `CONTEXT.md` before you change domain terms or business rules. Decisions live in `docs/adr/`.
- [TypeScript and code structure](docs/agent-guidelines/typescript.md)
- [React and accessibility](docs/agent-guidelines/react.md)
- [Stripe payments](docs/agent-guidelines/payments.md)
- [Database and migrations](docs/agent-guidelines/database.md)
- [Infrastructure, environment, and deployment](docs/agent-guidelines/infrastructure.md)
- [Security and performance](docs/agent-guidelines/security-performance.md)
- [Linting, Knip, and suppressions](docs/agent-guidelines/tooling.md)

## Context files

- [apps/web/AGENTS.md](apps/web/AGENTS.md) (TanStack Start storefront, admin, routes, and server functions)
- [packages/db/AGENTS.md](packages/db/AGENTS.md) (Drizzle schema, migrations, and local D1 tooling)
- [packages/infra/AGENTS.md](packages/infra/AGENTS.md) (Alchemy resources and Cloudflare deployment)
- [packages/payments/AGENTS.md](packages/payments/AGENTS.md) (Stripe checkout and webhook domain logic)
- [packages/ui/AGENTS.md](packages/ui/AGENTS.md) (shared UI components, styles, and shadcn configuration)

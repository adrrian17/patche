# Patche

Patche is an online stationery store for notebooks, calendars, planners, and related office goods. The storefront will use Stripe for payments.

## Project status

The repository contains the storefront and admin application, authentication, catalog and inventory management, Stripe checkout and webhook processing, digital file storage, shared UI, and Cloudflare infrastructure.

GitHub Actions runs formatting, linting, type checks, Knip, the build, unit, integration, and browser E2E tests, and a migration check on pushes to `main` and pull requests. One aggregate `Check` job gates merges and deploys.

## Stack

- Vite+ (`vp`), pnpm, and Node 24
- TypeScript and React
- TanStack Start and TanStack Router
- Tailwind CSS and shared shadcn/ui primitives
- Better Auth
- Drizzle ORM and Cloudflare D1
- Alchemy and Cloudflare Workers
- Stripe Checkout and verified webhooks for payments
- Ultracite presets for Oxlint and Oxfmt, run by Vite+

## Getting started

Use the Node and pnpm versions pinned in `package.json` (`engines.node` and `packageManager`). Install [Vite+](https://viteplus.dev) once to get `vp`, which also manages the Node version.

```bash
pnpm install
pnpm dev
```

`pnpm dev` runs `alchemy dev`, which emulates D1, R2, and email locally. The application is available at [http://localhost:3001](http://localhost:3001).

## Database

Patche uses Cloudflare D1 with Drizzle ORM. Schema definitions live in `packages/db/src/schema`, and generated migrations live in `packages/db/src/migrations`.

Generate a migration from the repository root:

```bash
pnpm db:generate
```

Review generated SQL before deployment. Runtime access uses the `DB` binding declared in `packages/infra/alchemy.run.ts`.

To inspect the local database, start the application once so Alchemy creates its local D1 state, then open Drizzle Studio:

```bash
pnpm dev
pnpm db:studio
```

Alchemy applies the committed migrations in `packages/db/src/migrations` on every `alchemy dev` and `alchemy deploy`.

## Payments

Stripe Checkout handles payments. Patche calculates order totals on the server and treats verified Stripe webhooks as the source of truth for payment completion. A physical Checkout reserves Stock before the Stripe session is created. Failed and expired sessions release their reservations.

Payment implementation rules are documented in [docs/agent-guidelines/payments.md](docs/agent-guidelines/payments.md).

## End-to-end tests

Run the Playwright suite against a fresh local D1 database and the local Workers runtime:

```bash
pnpm test:e2e
```

Install Chromium first if Playwright has not been set up locally:

```bash
pnpm --filter web exec playwright install chromium
```

The suite covers storefront smoke checks and email/password authentication, email verification, and password recovery. On failure, Playwright saves an HTML report, screenshots, and traces under `apps/web/playwright-report` and `apps/web/test-results`.

## UI development

Reusable primitives and shared styles belong in `packages/ui`. Storefront-specific blocks belong in `apps/web`.

- Edit design tokens and global styles in `packages/ui/src/styles/globals.css`.
- Edit shared primitives in `packages/ui/src/components`.
- Configure shadcn/ui aliases in `packages/ui/components.json` and `apps/web/components.json`.

Add shared primitives from the repository root:

```bash
pnpm dlx shadcn@latest add accordion dialog popover sheet table -c packages/ui
```

Import shared components through the UI package:

```tsx
import { Button } from "@patche/ui/components/button";
```

Run the shadcn/ui CLI from `apps/web` when adding a block used only by the storefront.

## Deployment

`packages/infra/alchemy.run.ts` declares every Cloudflare resource: the web Worker, the D1 database, the media and digital R2 buckets, and the email binding. Alchemy creates and updates those resources, applies D1 migrations, builds the app with Vite, and uploads the Worker. The Worker is served from its `workers.dev` URL, which Alchemy also passes to the app as `BETTER_AUTH_URL` and `MEDIA_PUBLIC_BASE_URL`. The Worker proxies media requests.

Varlock validates the root `.env.schema` and passes secrets to Alchemy as environment variables. `APP_ENV` defaults to `production`. Pull request previews set `preview`. `production` and `preview` read every secret from process env (GitHub Actions secrets in CI, your shell for a local deploy) and fail when one is missing. `pnpm dev` sets `development` and `pnpm test:e2e` sets `e2e`. Both run on local D1, R2, and email, so they use placeholders from `.env.schema` and need no setup.

`pnpm dev` boots without any secret, using a placeholder `STRIPE_SECRET_KEY`. Checkout and the E2E suite need a real Stripe test-mode key. Put it once in a git-ignored `.env.local` at the repository root:

```bash
STRIPE_SECRET_KEY=sk_test_...
```

Use `.env.development.local` or `.env.e2e.local` instead when dev and E2E need different Stripe sandboxes. Run `APP_ENV=e2e pnpm exec varlock load` to check the result.

Deploy production from your machine:

```bash
pnpm exec alchemy profile edit   # once, to connect your Cloudflare account
pnpm run deploy      # deploys the production stage from packages/infra
```

Deployment state lives in a Cloudflare Worker that Alchemy creates on the first deploy, so any authorized machine sees the same resources. Local development and E2E keep their state in `packages/infra/.alchemy` and need no Cloudflare credentials.

GitHub Actions deploys on its own. A push to `main` deploys the `production` stage. Each pull request deploys an isolated `pr-<number>` stage, comments the Worker URL on the pull request, and destroys that stage when the pull request closes. Preview stages run with `APP_ENV=preview`. The deploy and cleanup jobs read secrets from GitHub Environments, so the same secret names hold different values per environment:

- `production` and `preview` environments: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `BETTER_AUTH_SECRET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `STRIPE_SECRET_KEY`, and `STRIPE_WEBHOOK_SECRET`. The `preview` environment holds the former Development values.
- Repository secret: `STRIPE_SECRET_KEY_TEST`, a Stripe test-mode key for the E2E job.

Any other stage name deploys an isolated copy of the whole stack, for example `APP_ENV=preview pnpm exec varlock run -- vp run --filter @patche/infra deploy --stage preview` with the preview secrets exported in your shell. Remove it with `pnpm destroy --stage preview`.

## Quality checks

These are the checks CI runs:

```bash
pnpm check
pnpm check-types
pnpm knip:check
pnpm build
pnpm test
pnpm test:integration
pnpm test:e2e
```

Use `pnpm fix` to apply automatic lint and formatting fixes.

## Repository structure

```text
patche/
├── apps/
│   └── web/          # TanStack Start storefront
├── packages/
│   ├── auth/         # Better Auth configuration
│   ├── config/       # Shared TypeScript configuration
│   ├── db/           # Drizzle schema and D1 migrations
│   ├── email/        # React Email templates
│   ├── env/          # Typed environment variables
│   ├── infra/        # Alchemy stack and Cloudflare resources
│   ├── payments/     # Stripe checkout and webhook logic
│   ├── storage/      # R2 keys and signed URLs
│   └── ui/           # Shared components and styles
└── docs/
    └── agent-guidelines/
```

## Commands

- `pnpm dev`: start the app with `alchemy dev` and local D1, R2, and email
- `pnpm build`: build the workspace
- `pnpm check-types`: type-check the workspace
- `pnpm test`: run the unit tests with Vitest
- `pnpm test:integration`: test the Stripe webhook against local Cloudflare D1
- `pnpm test:e2e`: run Playwright browser tests against local Cloudflare Workers and D1
- `pnpm check`: check linting and formatting
- `pnpm fix`: apply lint and formatting fixes
- `pnpm knip:check`: find unused files, dependencies, and exports with Knip
- `pnpm db:generate`: generate Drizzle migrations
- `pnpm db:studio`: inspect the local Alchemy D1 database
- `pnpm run deploy`: deploy production with Alchemy

Contributor and coding instructions start in [AGENTS.md](AGENTS.md).

# Patche agent guide

Patche is an online stationery store for notebooks, calendars, planners, and related office goods, with payments built on Stripe.

## Stack

- TypeScript and React 19 on Bun 1.4
- TanStack Start and TanStack Router
- Turborepo with Bun workspaces
- Drizzle ORM on Cloudflare D1
- Alchemy with Cloudflare Workers, D1, and R2

## Build approach

Tracer Bullet: prove the whole pipe with one thin working thread, then thicken one segment at a time.

## Essentials

- Use the Node and pnpm versions pinned in `package.json` (`engines.node`, `packageManager`). Prefer `pnpm install`, `pnpm <script>`, and `pnpm exec` over npm or npx. Vite+ (`vp`) runs the tasks, checks, and tests.
- Build the workspace with `pnpm build`.
- Type-check the workspace with `pnpm check-types`.
- Check changed code with `pnpm check`; apply automated fixes with `pnpm fix`.
- Run the test suite with `pnpm test`.
- Run the Cloudflare and D1 integration suite with `pnpm test:integration`.
- Run the Playwright E2E suite with `pnpm test:e2e`.
- Read `CONTEXT.md` before changing domain terms or business rules.
- Read the testing approach in [docs/agent-guidelines/testing.md](docs/agent-guidelines/testing.md) before writing any code, because it decides when tests come first.

## Task-specific guidance

Read only the guides relevant to the files you are changing:

- [TypeScript and code structure](docs/agent-guidelines/typescript.md)
- [React and accessibility](docs/agent-guidelines/react.md)
- [Stripe payments](docs/agent-guidelines/payments.md)
- [Database and migrations](docs/agent-guidelines/database.md)
- [Infrastructure and deployment](docs/agent-guidelines/infrastructure.md)
- [Testing](docs/agent-guidelines/testing.md)
- [Security and performance](docs/agent-guidelines/security-performance.md)
- [Linting and formatting](docs/agent-guidelines/tooling.md)

## Context files

- [apps/web/AGENTS.md](apps/web/AGENTS.md) (TanStack Start storefront, admin, routes, and server functions)
- [packages/db/AGENTS.md](packages/db/AGENTS.md) (Drizzle schema, migrations, and local D1 tooling)
- [packages/infra/AGENTS.md](packages/infra/AGENTS.md) (Alchemy resources and Cloudflare deployment)
- [packages/payments/AGENTS.md](packages/payments/AGENTS.md) (Stripe checkout and webhook domain logic)
- [packages/ui/AGENTS.md](packages/ui/AGENTS.md) (shared UI components, styles, and shadcn configuration)

# Infrastructure, environment, and deployment

Apply these rules when changing Cloudflare resources, environment values, or deployment scripts.

## Resources

- `packages/infra/alchemy.run.ts` is the source of truth for Cloudflare resources and Worker bindings. Alchemy creates, updates, and deletes what it declares.
- Pin `alchemy`, `effect`, and `@effect/platform-*` to exact versions. Alchemy v2 is in beta and breaks between releases.
- Alchemy applies D1 migrations from `packages/db/src/migrations` on every `alchemy dev` and `alchemy deploy`. Review migration SQL before production deploys.

## Environment values

Varlock validates every value against the root `.env.schema`. `APP_ENV` picks the environment: `development`, `e2e`, `preview`, or `production`. It defaults to `production`.

- `vp run dev` sets `development` and `vp run test:e2e` sets `e2e`. Both run on local D1, R2, and email, so `.env.schema` gives them placeholders and they need no setup. `vp run dev` boots with a placeholder `STRIPE_SECRET_KEY`.
- Checkout and the E2E suite need a real Stripe test-mode key. The developer puts it in a git-ignored `.env.local` at the repository root (`STRIPE_SECRET_KEY=sk_test_...`). `.env.development.local` or `.env.e2e.local` override it per environment. Check the result with `APP_ENV=e2e vp exec varlock load --agent`, which redacts sensitive values.
- `production` and `preview` have no defaults. Every secret comes from process env and the run fails when one is missing. In CI the deploy job reads them from the `production` or `preview` GitHub Environment, so the same secret names hold different values per environment: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `BETTER_AUTH_SECRET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `STRIPE_SECRET_KEY`, and `STRIPE_WEBHOOK_SECRET`. `CF_ACCOUNT_ID` defaults to `CLOUDFLARE_ACCOUNT_ID`.
- Read secrets in `alchemy.run.ts` with `Config.Redacted`. Never commit a secret value.
- A new secret needs these edits: `.env.schema`, `alchemy.run.ts`, the `env` blocks that list secrets in `.github/workflows/ci.yml` and `.github/workflows/preview-cleanup.yml`, and both GitHub Environments. The operator sets the GitHub Environment values.

## Deployment

- `vp run dev` runs `alchemy dev` in `packages/infra` against local emulators, with state in `packages/infra/.alchemy`. It needs no Cloudflare credentials.
- GitHub Actions deploys after the `Check` job passes. A push to `main` deploys the `production` stage. Each pull request deploys an isolated `pr-<number>` stage with `APP_ENV=preview` and seeds its demo catalog. Closing the pull request destroys that stage, through `packages/infra/scripts/guarded-destroy.sh`, which refuses any stage but `pr-<number>` and any resource outside the preview allowlist. Both `preview-cleanup.yml` and the deploy job in `ci.yml` call it, so change the allowlist there only.
- `vp run deploy` deploys `production` from a machine, with the production secrets exported in the shell. Connect Cloudflare once per machine with `vp exec alchemy profile edit`. Deployment state lives in Alchemy's Cloudflare state store, so every machine sees the same resources.
- Run a deploy or destroy only when the operator asks. Inspect a stage's resources before `vp run destroy --stage <stage>`. Destroying `production` needs explicit operator approval.

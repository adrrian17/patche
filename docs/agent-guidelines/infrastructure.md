# Infrastructure and deployment

Apply these rules when changing Cloudflare resources or deployment scripts.

- `packages/infra/alchemy.run.ts` is the source of truth for Cloudflare resources and Worker bindings. Alchemy creates, updates, and deletes what it declares.
- Pin `alchemy`, `effect`, and `@effect/platform-*` to exact versions. Alchemy v2 is in beta and breaks between releases.
- Keep Worker secrets in Varlock's root `.env.schema`, read from process env for `production` and `preview` and from placeholders for local `development` and `e2e`, and read them in `alchemy.run.ts` with `Config.Redacted`. Do not commit secret values.
- `pnpm dev` runs `alchemy dev` in `packages/infra` against local emulators with state in `packages/infra/.alchemy`. It needs no Cloudflare credentials.
- `pnpm run deploy` deploys the `production` stage. Deployment state lives in Alchemy's Cloudflare state store, so connect Cloudflare once per machine with `pnpm exec alchemy profile edit`.
- GitHub Actions deploys `production` on pushes to `main` and an isolated `pr-<number>` stage for each pull request. Closing the pull request destroys that stage. The deploy and cleanup jobs use the `production` and `preview` GitHub Environments, so the same secret names (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `BETTER_AUTH_SECRET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`) hold different values per environment. `CF_ACCOUNT_ID` defaults to `CLOUDFLARE_ACCOUNT_ID`.
- Alchemy applies D1 migrations from `packages/db/src/migrations` on every deploy. Review migration SQL before deploying production.
- Inspect a stage's resources before `alchemy destroy`. Destroying `production` needs explicit user approval.

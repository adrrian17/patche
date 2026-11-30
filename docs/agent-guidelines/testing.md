# Testing

Apply these rules when adding or changing tests.

## Approach

- Never write unit tests after you write code.
- Prove features with end-to-end tests. Every E2E test ends by producing an artifact that can be checked and reproduced.
- If you must test a system in isolation, first write down every way it could fail, then write the code.

## Suites

| Command | Runs | Files |
| --- | --- | --- |
| `vp run test` | Vitest unit tests, through `vp test run` with the `test` block of the root `vite.config.ts` | `packages/*/src/**/*.test.ts`, `apps/web/src/**/*.test.ts` |
| `vp run test:integration` | Vitest in the Workers runtime against a local D1 database with every committed migration applied (`apps/web/vitest.config.ts`) | `apps/web/src/**/*.integration.ts` |
| `vp run test:e2e` | Playwright against `alchemy dev` with `APP_ENV=e2e` and a fresh local D1 database | `apps/web/e2e/**/*.spec.ts` |

Pass a path to run part of the unit suite, for example `vp run test packages/payments`.

E2E runs Stripe Checkout, so it needs a real Stripe test-mode key in the git-ignored root `.env.local` (`STRIPE_SECRET_KEY=sk_test_...`). Every other E2E value is a placeholder in `.env.schema`. CI passes the `STRIPE_SECRET_KEY_TEST` repository secret instead. Install Chromium once with `vp exec --filter web playwright install chromium`.

## Mechanics

- Import test APIs from `vite-plus/test`, not from `vitest`.
- Write `it()` blocks and put every assertion inside one.
- Use promises or `async`/`await` for asynchronous tests rather than `done` callbacks.
- Do not commit focused or disabled tests such as `.only` or `.skip`.
- Keep suites shallow. Add nested `describe` blocks only when they clarify distinct behavior or setup.

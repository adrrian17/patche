# Scope: Patche

Patche is an online stationery store (notebooks, calendars, planners, office goods) with Stripe payments. This slice adds an end to end test suite over the critical paths, so you can ship new features without fear of regressions.

**Build approach:** Tracer Bullet (prove the whole pipe with one thin working thread, then thicken one segment at a time). **Workflow:** Beta (after `/develop`, run `/check verify`, then `/test`). The project default level of rigor. `/architect` is the recommended first stop for a feature with a real decision, but skippable when you already know the build. Any feature can carry its own tag (e.g. `· GA`) to do more or less.

_These are recommendations to keep your build orderly, not requirements. Skip anything that does not fit: if you already know how to build a feature, use `/develop` and skip `/architect`. You decide when a feature is `done`._

The decisions for this slice were settled in a grilling session and are recorded below. Read them before building any feature.

### Slice decisions

1. **Coverage:** auth, admin catalog, purchase, and post sale run in E2E. Stock reservation release and Download Grants stay in the Miniflare integration suite.
2. **Tool:** Playwright in `apps/web/e2e/`, Chromium only.
3. **Stripe:** real test mode in a dedicated E2E sandbox, with no cleanup (names get a per run suffix). The purchase happy path pays in hosted Checkout (`4242…`); other scenarios use synthetic events where the handler allows it.
4. **Webhook delivery:** no Stripe CLI. After paying, the test fetches the real event with `stripe.events.list({ type })`, filters by session or payment intent, signs it with `STRIPE_WEBHOOK_SECRET`, and POSTs it to `/api/stripe/webhook`. The same helper signs synthetic events. `checkout.session.completed` calls `sessions.listLineItems`, so it needs a real session; `charge.refunded` only touches D1.
5. **Login:** real email/password authentication. Registration verifies email through the message that `alchemy dev` writes under `.alchemy/local/email/`; recovery also covers existing Customers without credentials. The Admin role is set directly in the local D1 SQLite file. A Playwright setup project logs in once per role and saves `storageState`. Better Auth `testUtils` was ruled out because it has no HTTP routes and would need a privileged test route inside the Worker; revisit if tests need many roles or users.
6. **Server under test:** `alchemy dev --stage e2e`, whose state is wiped each run so D1 and R2 start empty. Move to a production-like server once a real storefront and cart exist.
7. **Secrets:** `APP_ENV=e2e` in `.env.schema` uses placeholders locally except `STRIPE_SECRET_KEY`, which comes from a git-ignored `.env.local`; CI reads it from the `STRIPE_SECRET_KEY_TEST` GitHub secret.
8. **Catalog fixtures:** the admin catalog test drives the UI. Other tests create fixtures by calling the catalog server functions with the admin session (`page.request`), falling back to a UI helper `createActiveProduct()` if that isn't clean. Each test creates its own Variant so tests can run in parallel.
9. **Digital Variant:** under `alchemy dev` the admin upload goes through the Worker into local R2 (`DIGITAL_UPLOAD_TRANSPORT=worker`), so E2E uploads and downloads a real Digital File. Deployed stages keep presigned PUT, which E2E does not exercise.
10. **Runner:** `workers: 2` in CI, retries 1 in CI and 0 locally, traces and screenshots kept on failure.
11. **CI:** a separate E2E job on every PR that uploads the Playwright report and traces when a test fails.

Open questions: whether catalog server functions can be called cleanly from `page.request` (settle in feature 3); whether a refund restocks Physical Stock (check `CONTEXT.md` before feature 5). Changes to the hosted Checkout page may break purchase tests, an accepted risk.

## At a glance

| #   | Feature                         | Phase      | Status      |
| --- | ------------------------------- | ---------- | ----------- |
| A   | Email/password auth             | Existing   | existing    |
| B   | Admin catalog                   | Existing   | existing    |
| C   | Admin orders and refunds        | Existing   | existing    |
| D   | Checkout and Stripe webhooks    | Existing   | in-progress |
| E   | Public storefront               | Existing   | in-progress |
| 1   | E2E harness                     | Foundation | done        |
| 2   | Auth E2E and CI job             | Slice 1    | done        |
| 7   | Checkout without Stripe catalog | Slice 2    | done        |
| 3   | Admin catalog E2E               | Slice 2    | done        |
| 4   | Purchase E2E                    | Slice 3    | done        |
| 5   | Post sale E2E                   | Slice 4    | done        |
| 6   | Payments integration coverage   | Slice 5    | done        |
| 8   | Purchase E2E on the storefront  | Slice 6    | done        |
| 9   | Customer orders page            | Slice 7    | done        |
| 10  | Home images in R2               | Slice 8    | done        |

## Already built

### A. Email/password auth · existing

Sign in and register with email/password, verify new emails, recover passwords (including existing Customers without credentials), sign out, protected routes, admin role check. code in `packages/auth/`, `apps/web/src/routes/login.tsx`, `apps/web/src/routes/reset-password.tsx`

### B. Admin catalog · existing

Products, Variants, Categories, Media, Digital Files, Stock Movements and Shipping Rate, each save mirrored to Stripe. code in `apps/web/src/functions/catalog.ts`, `apps/web/src/routes/admin/`

### C. Admin orders and refunds · existing

Order list and detail, Fulfillment Status updates, refunds that settle through the `charge.refunded` webhook. code in `apps/web/src/functions/refund-order.ts`, `apps/web/src/routes/admin/`

### D. Checkout and Stripe webhooks · in-progress

Server priced hosted Stripe Checkout with Checkout Reservations, and idempotent webhook handling that creates Orders. The storefront cart starts it, and the E2E suite covers the purchase through the storefront. code in `packages/payments/`, `apps/web/src/lib/payments.server.ts`

### E. Public storefront · in-progress

Home, product list and detail, and a browser cart that starts hosted Checkout. Demo catalog seed for local development (`bun run --cwd apps/web seed:storefront`). Covered by the E2E purchase path. code in `apps/web/src/routes/_store/`, `apps/web/src/components/storefront/`, `apps/web/scripts/seed-storefront/`

## Foundations

### 1. E2E harness

Playwright in `apps/web/e2e/`, running against `alchemy dev --stage e2e` with `APP_ENV=e2e` and an isolated D1 that is wiped each run. Shared helpers: password login and email verification from the local email file, admin promotion via local D1, Stripe event fetch and signing, catalog fixtures, and `storageState` per role. **Done when:** `bun run test:e2e` boots a clean app, logs in a Customer and an Admin through the setup project, and a smoke test passes with a trace kept on failure.

- [x] `/develop e2e harness`

## Slice 1: Auth E2E and CI job

### 2. Auth E2E and CI job

The thin thread through every layer: real email/password login, protected routes, and a CI job that runs the suite on each PR. **Done when:** register, sign out, and Customer blocked from `/admin` pass locally and in CI, and CI uploads the Playwright report and traces when a test fails.

- [x] `/develop auth e2e and ci job`

code in `apps/web/e2e/auth.spec.ts`, `.github/workflows/ci.yml` (job `e2e`)

## Slice 2: Admin catalog E2E

### 7. Checkout without Stripe catalog · GA · done

Stop creating Products and Prices in Stripe. Checkout sends each line's price and name inline, read from D1 at payment time, so the catalog lives only in Patche (in line with ADR 0001). Removes the Stripe calls and their rollback code from create, edit, archive and price change. **Done when:** creating, editing, archiving and repricing a Product or Variant makes no Stripe call, a Checkout charges the D1 price, existing Orders still reconcile through webhooks, and the columns `stripe_product_id` and `stripe_price_id` are gone.

Spec: [0001](../specs/_root/0001-checkout-without-stripe-catalog.md) · code in `packages/payments/src/checkout.ts`, `apps/web/src/functions/catalog.ts`, `apps/web/src/lib/payments.server.ts`, `packages/db/src/schema/catalog.ts`

- [x] Design it (spec): `/architect checkout without stripe catalog`
- [x] Build it: `/develop checkout without stripe catalog`
  - [x] Inline `price_data` checkout and webhook reading names from line item metadata (AC-2, AC-3, AC-4, AC-5)
  - [x] Catalog server functions without Stripe, admin copy, ADR 0005 (AC-1, AC-7, AC-8)
  - [x] Migration dropping the Stripe catalog columns, proven by the safety check (AC-5, AC-6)
- [x] Verify it: `/check verify checkout without stripe catalog`
- [x] Test it: `/test checkout without stripe catalog`
- [x] Review it (fresh model): `/check review checkout without stripe catalog`
- [x] Document it: `/document checkout without stripe catalog`

### 3. Admin catalog E2E · done

The Admin manages the catalog through the UI, and the tests check that changes persist in D1. **Done when:** create Category, Product and Physical Variant and verify them after reload; change a price and verify the saved price; archive and verify the archived state; upload Media, record a Stock Movement with the low stock warning, and change the Shipping Rate all pass.

code in `apps/web/e2e/admin-catalog.spec.ts`, `apps/web/e2e/product-media.spec.ts`, `apps/web/e2e/support/promote-to-admin.ts`

- [x] `/develop admin catalog e2e`
- [x] `/check verify admin catalog e2e`
- [x] `/test admin catalog e2e`

## Slice 3: Purchase E2E

### 4. Purchase E2E · done

A Customer pays in hosted Stripe Checkout, and the real event is signed and posted to the webhook. **Done when:** a paid Order shows in admin with Order Items at the captured price and Stock decremented, and a Checkout cannot start without enough Stock.

- [x] `/develop purchase e2e`
- [x] `/test purchase e2e`

code in `apps/web/e2e/purchase.spec.ts`, `apps/web/e2e/support/seed-product.ts`

## Slice 4: Post sale E2E

### 5. Post sale E2E · done

After a real purchase, the Admin fulfills and refunds the Order. **Done when:** an Order moves shipped then delivered, and a refund goes `refund_pending` then `refunded` once the real `charge.refunded` event is posted.

- [x] `/develop post sale e2e`
- [x] `/test post sale e2e`

code in `apps/web/e2e/purchase.spec.ts`, `apps/web/src/routes/admin/orders/$orderId.tsx`

## Slice 5: Payments integration coverage

### 6. Payments integration coverage · done

Cover in the Miniflare integration suite the rules that need no browser, and run that suite in CI. **Done when:** a Download Grant is created on completion and revoked on refund, a Checkout Reservation is released on `checkout.session.expired` and on `payment_intent.payment_failed`, and CI runs `test:integration`.

- [x] `/develop payments integration coverage`

code in `apps/web/src/lib/payments.integration.ts`, `.github/workflows/ci.yml` (step `Run integration tests`)

## Slice 6: Purchase E2E on the storefront

### 8. Purchase E2E on the storefront · done

Move the purchase and post sale E2E tests from `/dev/checkout` to the real storefront and cart, then remove `/dev/checkout`. **Done when:** a Customer adds a Product to the cart, pays in hosted Checkout, and the Order shows in admin, with `/dev/checkout` deleted and the suite green in CI.

- [x] `/develop purchase e2e on the storefront`
- [x] `/test purchase e2e on the storefront`

## Slice 7: Customer orders page

### 9. Customer orders page · done

A signed in Customer sees their Orders and downloads the Digital Files they bought, from `/dashboard`. **Done when:** a Customer lists their Orders, opens one, and downloads a purchased Digital File through a Download Grant.

- [x] Design it: `/architect customer orders page`
- [x] Verify the customer list, detail, and download flow in E2E.
- [x] Verify a real Digital File upload and download in E2E (`apps/web/e2e/digital-download.spec.ts`).

code in `apps/web/src/functions/customer-orders.ts`, `apps/web/src/routes/_auth/dashboard/`, and `apps/web/src/components/customer/order-status.tsx`

## Slice 8: Home images in R2

### 10. Home images in R2 · done

The three home page images live in the repo (`apps/web/public/storefront/`). Serve them from R2 instead, which needs an upload path that does not depend on a Product. **Done when:** the home page renders its hero and collection images from R2 and no image file is committed.

- [x] Design it (spec): [0002](../specs/_root/0002-home-images-in-r2.md), Admin-managed slots in `store_setting`, proposed 2026-10-28
- [x] Build it: `/develop home images in r2`
- [x] Verify it: `apps/web/e2e/home-images.spec.ts` plus the full E2E suite passed locally on 2026-10-28 (27 tests).

code in `apps/web/src/functions/home-images.ts`, `apps/web/src/routes/api/admin/home-images.ts`, `apps/web/src/routes/admin/settings.tsx`, and `apps/web/src/routes/_store/index.tsx`

## Deferred

Out of scope for the current build pass, kept so the plan stays honest.

- **Production like E2E server**: run against a production-like build after feature 8 moves the suite onto the real storefront and cart
- **Test only login route**: better-auth `testUtils` behind a test route, if many roles or users per test make magic link login too slow · needs a decision

## Legend

**Feature lifecycle**: `planned` → `in-progress` → `done`, plus `existing` (built before this workflow) and `dropped` (out of scope, kept for history).

- **Next step** = the first unticked box.
- **needs a decision** = run `/architect` first; otherwise go straight to `/develop`.
- **Workflow** Beta means: after `/develop`, run `/check verify`, then `/test`. A tier tag beside a heading (e.g. `· GA`) overrides it for that feature.
- **Pointer line** (`spec <n> · code in <path>`): the spec link is added by `/architect`, the code path by `/develop`.

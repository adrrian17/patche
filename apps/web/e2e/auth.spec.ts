import { expect, test } from "@playwright/test";

import { baseURL } from "./support/env";
import {
  emailLink,
  password,
  registerWithPassword,
  requestReset,
  signIn,
} from "./support/password-auth";
import { promoteToAdmin, removeCredential } from "./support/seed";

// Each test registers its own user, so signing out never kills the shared storageState sessions.
test.afterEach(async ({ page }, testInfo) => {
  await page.screenshot({ path: testInfo.outputPath("auth-result.png") });
});

function uniqueEmail(label: string) {
  return `${label}-${crypto.randomUUID()}@e2e.patche.test`;
}

test("registers with a password and verified email and lands on the dashboard", async ({
  page,
}) => {
  const email = uniqueEmail("register");
  await page.goto("/login");
  await page
    .getByRole("button", { name: "¿Aún no tienes cuenta? Regístrate" })
    .click();
  await page.getByLabel("Nombre", { exact: true }).fill("Nueva Cliente");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { exact: true, name: "Crear cuenta" }).click();
  await expect(
    page.getByRole("heading", { name: "Verifica tu correo" })
  ).toBeVisible();

  const unverified = await page.request.post("/api/auth/sign-in/email", {
    data: {
      callbackURL: `${baseURL}/auth/continue`,
      email,
      password,
    },
  });

  expect(unverified.status()).toBe(403);
  await page.goto(await emailLink(email, "/verify-email?"));
  await page.waitForURL("**/dashboard");

  await expect(page.getByText("Bienvenido, Nueva Cliente")).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();
});

test("signs out and loses access to the dashboard", async ({ page }) => {
  await registerWithPassword(page, {
    email: uniqueEmail("signout"),
    name: "Cliente Saliente",
  });

  const hydration = Promise.withResolvers<null>();
  await page.route("**/*", async (route) => {
    if (route.request().resourceType() === "script") {
      await hydration.promise;
    }

    await route.continue();
  });
  await page.goto("/dashboard", { waitUntil: "commit" });

  try {
    await expect(
      page.getByRole("button", { name: "Cerrar sesión" })
    ).toBeDisabled();
  } finally {
    hydration.resolve(null);
    await page.unrouteAll({ behavior: "wait" });
  }

  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL(/\/login$/u);

  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/u);
});

test.describe("Customer", () => {
  test.use({ storageState: "e2e/.auth/customer.json" });

  test("is sent away from /admin", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/dashboard$/u);
  });
});

test("rejects incorrect credentials and signs in with a password", async ({
  page,
}) => {
  const email = uniqueEmail("signin");
  await registerWithPassword(page, { email, name: "Cliente Contraseña" });
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL(/\/login$/u);
  await signIn(page, email, "wrong-password");
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "Correo o contraseña incorrectos" })
  ).toBeVisible();
  await signIn(page, email);
  await expect(page).toHaveURL(/\/dashboard$/u);
});

for (const status of [429, 500]) {
  test(`does not blame credentials for HTTP ${status}`, async ({ page }) => {
    await page.route("**/api/auth/sign-in/email", async (route) => {
      await route.fulfill({
        body: JSON.stringify({ message: "Temporary failure" }),
        contentType: "application/json",
        status,
      });
    });
    await signIn(page, uniqueEmail("temporary"));
    await expect(
      page.getByRole("alert").filter({
        hasText: "No pudimos iniciar sesión. Inténtalo de nuevo.",
      })
    ).toBeVisible();
    await expect(page).toHaveURL(/\/login$/u);
  });
}

test("recovers a legacy account, revokes sessions and rejects reused tokens", async ({
  page,
  browser,
}) => {
  const email = uniqueEmail("legacy");
  await registerWithPassword(page, { email, name: "Cliente Existente" });
  await promoteToAdmin(email);
  const userId = await removeCredential(email);
  const oldSession = await page.context().storageState();
  await requestReset(page, email);
  const link = await emailLink(email, "/reset-password/");
  await page.goto(link);
  const resetURL = page.url();
  await page.getByLabel("Nueva contraseña").fill("Patche-new-password-2026");
  await page.getByRole("button", { name: "Guardar contraseña" }).click();
  await expect(
    page.getByRole("heading", { name: "Iniciar sesión" })
  ).toBeVisible();
  await signIn(page, email, password);
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "Correo o contraseña incorrectos" })
  ).toBeVisible();
  await signIn(page, email, "Patche-new-password-2026");
  await expect(page).toHaveURL(/\/admin$/u);
  const session = await page.request.get("/api/auth/get-session");
  const sessionData = await session.json();
  expect(sessionData.user.id).toBe(userId);
  expect(sessionData.user.name).toBe("Cliente Existente");
  expect(sessionData.user.role).toBe("admin");
  const context = await browser.newContext({ storageState: oldSession });
  const stalePage = await context.newPage();
  await stalePage.goto(`${baseURL}/dashboard`);
  await expect(stalePage).toHaveURL(/\/login$/u);
  await context.close();
  await page.goto(resetURL);
  await page.getByLabel("Nueva contraseña").fill("Another-password-2026");
  await page.getByRole("button", { name: "Guardar contraseña" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "El enlace ya no es válido" })
  ).toBeVisible();
});

test("recovery does not disclose unknown accounts and rejects invalid links", async ({
  page,
}) => {
  await requestReset(page, uniqueEmail("unknown"));
  await page.goto("/reset-password?error=INVALID_TOKEN");
  await expect(page.getByRole("alert")).toContainText(
    "El enlace ya no es válido"
  );
  await expect(
    page.getByRole("button", { name: "Guardar contraseña" })
  ).toHaveCount(0);

  const response = await page.request.post("/api/auth/sign-in/magic-link", {
    data: { email: uniqueEmail("disabled") },
  });

  expect(response.status()).toBe(404);
});

test("replaces an existing password through recovery", async ({ page }) => {
  const email = uniqueEmail("reset");
  await registerWithPassword(page, { email, name: "Cliente Recuperación" });
  await requestReset(page, email);
  await page.goto(await emailLink(email, "/reset-password/"));
  await page.getByLabel("Nueva contraseña").fill("Replacement-password-2026");
  await page.getByRole("button", { name: "Guardar contraseña" }).click();
  await expect(
    page.getByRole("heading", { name: "Iniciar sesión" })
  ).toBeVisible();
  await expect(
    page.getByText(
      "Contraseña guardada. Inicia sesión con tu nueva contraseña."
    )
  ).toBeVisible();
  await signIn(page, email);
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "Correo o contraseña incorrectos" })
  ).toBeVisible();
  await signIn(page, email, "Replacement-password-2026");
  await expect(page).toHaveURL(/\/dashboard$/u);
});

import type { Stripe } from "@patche/payments";
import { expect, test } from "@playwright/test";
import type { Frame, Page } from "@playwright/test";

import { baseURL } from "./support/env";
import { registerWithPassword } from "./support/password-auth";
import { seedProduct, seedStock, seedVariant } from "./support/seed";
import { findStripeEvent, postSignedEvent } from "./support/stripe-events";

test.use({ storageState: "e2e/.auth/customer.json" });

// The Product page is the first stop of every storefront purchase; the slug comes from seedProduct.
async function addToCartFromStorefront(page: Page, productId: string) {
  await page.goto(`/products/e2e-${productId}`);
  // The button stays disabled until the page hydrates; click once it is enabled so the item is added once.
  const addButton = page.getByRole("button", { name: "Agregar al carrito" });
  await expect(addButton).toBeEnabled({ timeout: 25_000 });
  await addButton.click();
  await page.getByRole("link", { name: /Carrito, 1 artículo/u }).click();
  await expect(
    page.getByRole("heading", { name: "Carrito de compras" })
  ).toBeVisible();
}

// Stripe renders the Checkout form in the page or in an iframe, and may add other iframes
// (such as a currency picker outside Mexico), so find the frame that holds the Email field.
async function checkoutForm(page: Page) {
  let form: Frame | undefined;
  await expect
    .poll(
      async () => {
        for (const frame of page.frames()) {
          try {
            const email = frame.getByRole("textbox", { name: "Email" });

            // oxlint-disable-next-line no-await-in-loop -- Stop at the first frame that holds the form.
            if ((await email.count()) > 0) {
              form = frame;

              return true;
            }
          } catch (error) {
            if (
              error instanceof Error &&
              error.message.includes("Frame was detached")
            ) {
              continue;
            }

            throw error;
          }
        }

        return false;
      },
      { timeout: 30_000 }
    )
    .toBe(true);

  if (!form) {
    throw new Error("Stripe Checkout form not found");
  }

  return form;
}

async function fillStripeField(page: Page, name: string, value: string) {
  await expect
    .poll(
      async () => {
        for (const frame of page.frames()) {
          const field = frame.getByRole("textbox", {
            name: new RegExp(name, "iu"),
          });

          try {
            // oxlint-disable-next-line no-await-in-loop -- Stripe can replace frames between checks.
            if (await field.isVisible()) {
              // oxlint-disable-next-line no-await-in-loop -- Fill the live frame before it is replaced.
              await field.fill(value);

              return true;
            }
          } catch (error) {
            if (
              error instanceof Error &&
              error.message.includes("Frame was detached")
            ) {
              continue;
            }

            throw error;
          }
        }

        return false;
      },
      { timeout: 30_000 }
    )
    .toBe(true);
}

test("purchase, fulfillment, and refund complete through Stripe", async ({
  browser,
  page,
}, testInfo) => {
  test.setTimeout(120_000);
  const customerEmail = `purchase-${crypto.randomUUID()}@e2e.patche.test`;
  await page.context().clearCookies();
  await registerWithPassword(page, {
    email: customerEmail,
    name: "Cliente Compra",
  });
  const productName = `Compra E2E ${crypto.randomUUID().slice(0, 8)}`;
  const variantName = "Tapa dura";
  const priceAmount = 25_000;
  const productId = await seedProduct(productName, "active");

  const variantId = await seedVariant({
    name: variantName,
    priceAmount,
    productId,
  });

  await seedStock(variantId, 2);

  await addToCartFromStorefront(page, productId);
  await page.getByRole("button", { name: "Proceder al pago" }).click();
  await expect(page).toHaveURL(/checkout\.stripe\.com/u, { timeout: 15_000 });

  const sessionId = page.url().match(/cs_test_[A-Za-z0-9]+/u)?.[0];

  if (!sessionId) {
    throw new Error("Stripe Checkout URL did not contain its Session ID");
  }

  const form = await checkoutForm(page);
  await form.getByRole("textbox", { name: "Email" }).fill(customerEmail);
  await form.getByRole("textbox", { name: "Full name" }).fill("Cliente E2E");

  // Stripe shows either a manual-entry button or an address autocomplete that expands once typed in.
  const manualAddress = form.getByRole("button", {
    name: "Enter address manually",
  });

  if ((await manualAddress.count()) > 0) {
    await manualAddress.click();
  }

  await form.getByLabel(/^address(?: line 1)?$/iu).fill("Av. Constitución 100");
  await form.getByRole("textbox", { name: "City" }).fill("Monterrey");
  await form
    .getByRole("combobox", { name: "State" })
    .selectOption({ label: "Nuevo León" });
  await form.getByRole("textbox", { name: /postal code|zip/iu }).fill("64000");
  await fillStripeField(page, "card number", "4242424242424242");
  await fillStripeField(page, "expiration", "1234");
  await fillStripeField(page, "security code|cvc", "123");

  // Stripe only sometimes asks "I am an AI agent and have followed the instructions above", and its checkbox has no label.
  const agentDisclosure = form
    .getByText(/I am an AI agent/u)
    .locator("input[type=checkbox]");

  if ((await agentDisclosure.count()) > 0) {
    // SAFETY: This locator resolves Stripe's native checkbox input.
    await agentDisclosure.evaluate((checkbox) =>
      (checkbox as HTMLInputElement).click()
    );
    await expect(agentDisclosure).toBeChecked();
  }

  // Outside Mexico Stripe pre-checks Link and then requires a phone number.
  // Stripe sometimes labels it "Save my information with Link for faster checkout".
  const saveInfo = form.getByRole("checkbox", {
    name: /Save my information (?:with Link )?for faster checkout/u,
  });

  if ((await saveInfo.count()) > 0 && (await saveInfo.isChecked())) {
    // SAFETY: This locator resolves Stripe's native checkbox input.
    await saveInfo.evaluate((checkbox) =>
      (checkbox as HTMLInputElement).click()
    );
    await expect(saveInfo).not.toBeChecked();
  }

  await form
    .getByRole("button", { name: /^(?:pay|pagar)$/iu })
    .last()
    .click();
  await expect(page).toHaveURL(/\/dashboard/u, { timeout: 60_000 });
  await expect(page).toHaveURL(`${baseURL}/dashboard`);
  await expect(
    page.getByRole("status").filter({ hasText: "¡Gracias por tu compra!" })
  ).toBeVisible();
  await page.goto("/cart");
  await expect(
    page.getByText("Tu carrito está vacío.", { exact: true })
  ).toBeVisible();

  let event: Stripe.Event | undefined;
  await expect(async () => {
    event = await findStripeEvent("checkout.session.completed", sessionId);
    expect(event).toBeDefined();
  }).toPass({ timeout: 30_000 });

  if (!event) {
    throw new Error("Stripe did not emit checkout.session.completed");
  }

  if (event.type !== "checkout.session.completed") {
    throw new Error("Stripe did not emit checkout.session.completed");
  }

  expect(event.data.object.amount_subtotal).toBe(priceAmount);
  const totalAmount = event.data.object.amount_total;

  if (totalAmount === null) {
    throw new Error("Stripe Checkout event did not contain its total");
  }

  const expectedTotal = new Intl.NumberFormat("es-MX", {
    currency: "MXN",
    style: "currency",
  }).format(totalAmount / 100);

  // SAFETY: events.list is unexpanded here, so the Payment Intent is an ID.
  const paymentIntentId = event.data.object.payment_intent as string | null;

  if (!paymentIntentId) {
    throw new Error("Stripe Checkout event did not contain a Payment Intent");
  }

  const webhookResponse = await postSignedEvent(page.request, event);
  expect(webhookResponse.status()).toBe(200);
  expect(await webhookResponse.json()).toMatchObject({
    received: true,
    result: "processed",
  });

  const adminContext = await browser.newContext({
    baseURL,
    storageState: "e2e/.auth/admin.json",
  });

  try {
    const adminPage = await adminContext.newPage();
    await adminPage.goto("/admin/orders");

    const orderRow = adminPage
      .getByRole("row")
      .filter({ hasText: customerEmail });

    await expect(orderRow).toContainText("Pagado");
    await expect(orderRow).toContainText(expectedTotal);
    await orderRow.getByRole("link").click();
    const itemRow = adminPage.getByRole("row").filter({ hasText: variantName });
    await expect(itemRow).toContainText(productName);
    await expect(itemRow).toContainText("$250.00");

    await adminPage.getByRole("button", { name: "Marcar enviada" }).click();
    await expect(adminPage.getByText("Enviado", { exact: true })).toBeVisible();
    await adminPage.getByRole("button", { name: "Marcar entregada" }).click();
    await expect(
      adminPage.getByText("Entregado", { exact: true })
    ).toBeVisible();

    await adminPage.getByRole("button", { name: "Reembolso total" }).click();
    await adminPage
      .getByRole("alertdialog", { name: "¿Reembolsar la orden completa?" })
      .getByRole("button", { name: "Reembolsar" })
      .click();
    await expect(
      adminPage.getByText("Reembolso pendiente", { exact: true })
    ).toBeVisible();

    let refundEvent: Stripe.Event | undefined;
    await expect(async () => {
      refundEvent = await findStripeEvent("charge.refunded", paymentIntentId);
      expect(refundEvent).toBeDefined();
    }).toPass({ timeout: 30_000 });

    if (!refundEvent) {
      throw new Error("Stripe did not emit charge.refunded");
    }

    const refundResponse = await postSignedEvent(
      adminPage.request,
      refundEvent
    );

    expect(refundResponse.status()).toBe(200);
    expect(await refundResponse.json()).toMatchObject({
      received: true,
      result: "processed",
    });
    await adminPage.reload();
    await expect(
      adminPage.getByText("Reembolsado", { exact: true })
    ).toBeVisible();

    await adminPage.goto("/admin/products");

    const productRow = adminPage
      .getByRole("row")
      .filter({ hasText: productName });

    await productRow.getByRole("button", { name: /variante/u }).click();
    await expect(
      adminPage.getByRole("list", { name: `Variantes de ${productName}` })
    ).toContainText("Stock 1");
    await testInfo.attach("paid-order", {
      body: await adminPage.screenshot({ fullPage: true }),
      contentType: "image/png",
    });
  } finally {
    await adminContext.close();
  }
});

test("does not start Checkout when Stock is insufficient", async ({
  page,
}, testInfo) => {
  const productName = `Sin Stock E2E ${crypto.randomUUID().slice(0, 8)}`;
  const productId = await seedProduct(productName, "active");

  const variantId = await seedVariant({
    name: "Tapa dura",
    priceAmount: 25_000,
    productId,
  });

  await seedStock(variantId, 1);

  await addToCartFromStorefront(page, productId);
  // Someone else takes the last unit after the cart loaded, so Checkout must refuse.
  await seedStock(variantId, -1, "adjusted");
  await page.getByRole("button", { name: "Proceder al pago" }).click();
  await expect(page.getByText("Stock insuficiente")).toBeVisible({
    timeout: 10_000,
  });
  await expect(page).toHaveURL(`${baseURL}/cart`);
  await expect(
    page.getByRole("heading", { level: 2, name: productName })
  ).toBeVisible();
  await testInfo.attach("insufficient-stock", {
    body: await page.screenshot({ fullPage: true }),
    contentType: "image/png",
  });
});

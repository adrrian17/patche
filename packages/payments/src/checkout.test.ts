import type Stripe from "stripe";
import { describe, expect, it } from "vite-plus/test";

import { startCheckout } from "./checkout";
import type { CheckoutDependencies } from "./checkout";
import type { ShippingPolicy } from "./shipping";

const inventoryDependencies = {
  activateInventoryReservation() {
    return Promise.resolve();
  },
  expireSession() {
    return Promise.resolve();
  },
  releaseInventoryReservation() {
    return Promise.resolve();
  },
  reserveInventory(
    _customerId: string,
    _items: { quantity: number; variantId: string }[],
    expiresAt: Date
  ) {
    return Promise.resolve({ expiresAt, id: "reservation_1" });
  },
} satisfies Pick<
  CheckoutDependencies,
  | "activateInventoryReservation"
  | "expireSession"
  | "releaseInventoryReservation"
  | "reserveInventory"
>;

async function shippingOptionsFor(
  policy: ShippingPolicy,
  items: { quantity: number; variantId: string }[]
) {
  let capturedParams: Stripe.Checkout.SessionCreateParams | undefined;

  const dependencies: CheckoutDependencies = {
    ...inventoryDependencies,
    createSession(params) {
      capturedParams = params;

      return Promise.resolve({
        id: "cs_test",
        url: "https://checkout.test",
      });
    },
    getShippingPolicy() {
      return Promise.resolve(policy);
    },
    getVariants() {
      return Promise.resolve([
        {
          id: "variant_physical",
          kind: "physical",
          name: "A5",
          priceAmount: 10_000,
          productName: "Cuaderno",
          stock: 10,
        },
        {
          id: "variant_digital",
          kind: "digital",
          name: "PDF",
          priceAmount: 5000,
          productName: "Planner",
          stock: 0,
        },
      ]);
    },
  };

  await startCheckout(
    { items, customerId: "customer_1", origin: "https://patche.mx" },
    dependencies
  );

  return capturedParams?.shipping_options;
}

function option(displayName: string, amount: number) {
  return [
    {
      shipping_rate_data: {
        display_name: displayName,
        fixed_amount: { amount, currency: "mxn" },
        type: "fixed_amount",
      },
    },
  ];
}

describe(startCheckout, () => {
  it("blocks checkout when a Physical Variant has no Stock", async () => {
    let sessionsCreated = 0;

    const dependencies: CheckoutDependencies = {
      ...inventoryDependencies,
      createSession() {
        sessionsCreated += 1;

        return Promise.resolve({ id: "cs_test", url: "https://checkout.test" });
      },
      getShippingPolicy() {
        return Promise.resolve({
          freeShippingMinimumAmount: 0,
          rateAmount: 1000,
        });
      },
      getVariants() {
        return Promise.resolve([
          {
            id: "variant_1",
            kind: "physical",
            name: "A5",
            priceAmount: 25_000,
            productName: "Cuaderno",
            stock: 0,
          },
        ]);
      },
    };

    await expect(
      startCheckout(
        {
          customerId: "customer_1",
          items: [{ quantity: 1, variantId: "variant_1" }],
          origin: "https://patche.mx",
        },
        dependencies
      )
    ).rejects.toThrow("Stock insuficiente para variant_1");
    expect(sessionsCreated).toBe(0);
  });

  it("sends the primary image and adds MX shipping for Physical checkout", async () => {
    let capturedParams: Stripe.Checkout.SessionCreateParams | undefined;
    let capturedOptions: Stripe.RequestOptions | undefined;

    const dependencies: CheckoutDependencies = {
      ...inventoryDependencies,
      createSession(params, options) {
        capturedParams = params;
        capturedOptions = options;

        return Promise.resolve({ id: "cs_test", url: "https://checkout.test" });
      },
      getShippingPolicy() {
        return Promise.resolve({
          freeShippingMinimumAmount: 0,
          rateAmount: 1500,
        });
      },
      getVariants() {
        return Promise.resolve([
          {
            id: "variant_1",
            imageUrl:
              "https://media.example/api/media/products/product_1/image_1",
            kind: "physical",
            name: "A5",
            priceAmount: 25_000,
            productName: "Cuaderno",
            stock: 3,
          },
        ]);
      },
    };

    await startCheckout(
      {
        customerId: "customer_1",
        items: [{ quantity: 2, variantId: "variant_1" }],
        origin: "https://patche.mx",
      },
      dependencies
    );

    expect(capturedParams?.line_items).toStrictEqual([
      {
        metadata: {
          productName: "Cuaderno",
          variantId: "variant_1",
          variantName: "A5",
        },
        price_data: {
          currency: "mxn",
          product_data: {
            images: [
              "https://media.example/api/media/products/product_1/image_1",
            ],
            name: "Cuaderno · A5",
          },
          unit_amount: 25_000,
        },
        quantity: 2,
      },
    ]);
    expect(capturedParams?.shipping_address_collection).toStrictEqual({
      allowed_countries: ["MX"],
    });
    expect(capturedParams?.shipping_options).toStrictEqual([
      {
        shipping_rate_data: {
          display_name: "Envío",
          fixed_amount: { amount: 1500, currency: "mxn" },
          type: "fixed_amount",
        },
      },
    ]);
    expect(
      JSON.parse(String(capturedParams?.metadata?.items ?? "null"))
    ).toStrictEqual([{ qty: 2, variantId: "variant_1" }]);
    expect({
      cancelUrl: capturedParams?.cancel_url,
      idempotencyKey: capturedOptions?.idempotencyKey,
      intentReservationId:
        capturedParams?.payment_intent_data?.metadata?.reservationId,
      expiresAt: capturedParams?.expires_at,
      reservationId: capturedParams?.metadata?.reservationId,
      successUrl: capturedParams?.success_url,
    }).toStrictEqual({
      cancelUrl:
        "https://patche.mx/cart?checkout=canceled&reservation=reservation_1",
      expiresAt: expect.any(Number),
      idempotencyKey: "checkout:reservation_1",
      intentReservationId: "reservation_1",
      reservationId: "reservation_1",
      successUrl: "https://patche.mx/dashboard?checkout=success",
    });
  });

  it("prices each Physical and Digital line inline from the catalog values", async () => {
    let capturedParams: Stripe.Checkout.SessionCreateParams | undefined;

    const dependencies: CheckoutDependencies = {
      ...inventoryDependencies,
      createSession(params) {
        capturedParams = params;

        return Promise.resolve({ id: "cs_test", url: "https://checkout.test" });
      },
      getShippingPolicy() {
        return Promise.resolve({
          freeShippingMinimumAmount: 0,
          rateAmount: 1500,
        });
      },
      getVariants() {
        return Promise.resolve([
          {
            id: "variant_physical",
            kind: "physical",
            name: "A5",
            priceAmount: 12_345,
            productName: "Cuaderno",
            stock: 3,
          },
          {
            id: "variant_digital",
            kind: "digital",
            name: "PDF",
            priceAmount: 23_456,
            productName: "Planner",
            stock: 0,
          },
        ]);
      },
    };

    await startCheckout(
      {
        customerId: "customer_1",
        items: [
          { quantity: 2, variantId: "variant_physical" },
          { quantity: 1, variantId: "variant_digital" },
        ],
        origin: "https://patche.mx",
      },
      dependencies
    );

    expect(capturedParams?.line_items).toStrictEqual([
      {
        metadata: {
          productName: "Cuaderno",
          variantId: "variant_physical",
          variantName: "A5",
        },
        price_data: {
          currency: "mxn",
          product_data: { name: "Cuaderno · A5" },
          unit_amount: 12_345,
        },
        quantity: 2,
      },
      {
        metadata: {
          productName: "Planner",
          variantId: "variant_digital",
          variantName: "PDF",
        },
        price_data: {
          currency: "mxn",
          product_data: { name: "Planner · PDF" },
          unit_amount: 23_456,
        },
        quantity: 1,
      },
    ]);
  });

  it("does not request shipping for a digital-only cart", async () => {
    let capturedParams: Stripe.Checkout.SessionCreateParams | undefined;
    let shippingPolicyReads = 0;

    const dependencies: CheckoutDependencies = {
      ...inventoryDependencies,
      createSession(params) {
        capturedParams = params;

        return Promise.resolve({ id: "cs_test", url: "https://checkout.test" });
      },
      getShippingPolicy() {
        shippingPolicyReads += 1;

        return Promise.resolve({
          freeShippingMinimumAmount: 0,
          rateAmount: 1500,
        });
      },
      getVariants() {
        return Promise.resolve([
          {
            id: "variant_1",
            kind: "digital",
            name: "A5",
            priceAmount: 25_000,
            productName: "Cuaderno",
            stock: 0,
          },
        ]);
      },
    };

    await startCheckout(
      {
        customerId: "customer_1",
        items: [{ quantity: 1, variantId: "variant_1" }],
        origin: "https://patche.mx",
      },
      dependencies
    );

    expect(capturedParams?.shipping_address_collection).toBeUndefined();
    expect(capturedParams?.shipping_options).toBeUndefined();
    expect(capturedParams?.cancel_url).toBe("https://patche.mx/cart");
    expect(shippingPolicyReads).toBe(0);
  });

  describe("free shipping minimum", () => {
    it("charges the rate when the subtotal is below the minimum", async () => {
      await expect(
        shippingOptionsFor(
          { freeShippingMinimumAmount: 20_000, rateAmount: 1500 },
          [{ quantity: 1, variantId: "variant_physical" }]
        )
      ).resolves.toStrictEqual(option("Envío", 1500));
    });

    it("makes shipping free when the subtotal equals the minimum", async () => {
      await expect(
        shippingOptionsFor(
          { freeShippingMinimumAmount: 20_000, rateAmount: 1500 },
          [{ quantity: 2, variantId: "variant_physical" }]
        )
      ).resolves.toStrictEqual(option("Envío gratis", 0));
    });

    it("counts Digital lines toward the subtotal", async () => {
      await expect(
        shippingOptionsFor(
          { freeShippingMinimumAmount: 15_000, rateAmount: 1500 },
          [
            { quantity: 1, variantId: "variant_physical" },
            { quantity: 1, variantId: "variant_digital" },
          ]
        )
      ).resolves.toStrictEqual(option("Envío gratis", 0));
    });

    it("always charges the rate when the minimum is 0", async () => {
      await expect(
        shippingOptionsFor({ freeShippingMinimumAmount: 0, rateAmount: 1500 }, [
          { quantity: 5, variantId: "variant_physical" },
        ])
      ).resolves.toStrictEqual(option("Envío", 1500));
    });

    it("never reads the policy for a digital-only cart", async () => {
      let reads = 0;

      const dependencies: CheckoutDependencies = {
        ...inventoryDependencies,
        createSession() {
          return Promise.resolve({
            id: "cs_test",
            url: "https://checkout.test",
          });
        },
        getShippingPolicy() {
          reads += 1;

          return Promise.resolve({
            freeShippingMinimumAmount: 1,
            rateAmount: 1500,
          });
        },
        getVariants() {
          return Promise.resolve([
            {
              id: "variant_digital",
              kind: "digital",
              name: "PDF",
              priceAmount: 5000,
              productName: "Planner",
              stock: 0,
            },
          ]);
        },
      };

      await startCheckout(
        {
          customerId: "customer_1",
          items: [{ quantity: 1, variantId: "variant_digital" }],
          origin: "https://patche.mx",
        },
        dependencies
      );

      expect(reads).toBe(0);
    });
  });

  it("allows checkout metadata at Stripe's 500-character boundary", async () => {
    let capturedParams: Stripe.Checkout.SessionCreateParams | undefined;

    const variantIds = Array.from({ length: 10 }, (_, index) =>
      `${index}`.padEnd(index === 0 ? 24 : 25, "a")
    );

    const dependencies: CheckoutDependencies = {
      ...inventoryDependencies,
      createSession(params) {
        capturedParams = params;

        return Promise.resolve({ id: "cs_test", url: "https://checkout.test" });
      },
      getShippingPolicy() {
        return Promise.resolve({ freeShippingMinimumAmount: 0, rateAmount: 0 });
      },
      getVariants() {
        return Promise.resolve(
          variantIds.map((id) => ({
            id,
            kind: "digital" as const,
            name: "A5",
            priceAmount: 100,
            productName: "Cuaderno",
            stock: 0,
          }))
        );
      },
    };

    await startCheckout(
      {
        customerId: "customer_1",
        items: variantIds.map((variantId) => ({ quantity: 1, variantId })),
        origin: "https://patche.mx",
      },
      dependencies
    );

    expect(capturedParams?.metadata?.items).toHaveLength(500);
  });

  it("rejects checkout metadata over Stripe's 500-character limit", async () => {
    let sessionsCreated = 0;

    const variantIds = Array.from({ length: 10 }, (_, index) =>
      `${index}`.padEnd(25, "a")
    );

    const dependencies: CheckoutDependencies = {
      ...inventoryDependencies,
      createSession() {
        sessionsCreated += 1;

        return Promise.resolve({ id: "cs_test", url: "https://checkout.test" });
      },
      getShippingPolicy() {
        return Promise.resolve({ freeShippingMinimumAmount: 0, rateAmount: 0 });
      },
      getVariants() {
        return Promise.resolve([]);
      },
    };

    await expect(
      startCheckout(
        {
          customerId: "customer_1",
          items: variantIds.map((variantId) => ({ quantity: 1, variantId })),
          origin: "https://patche.mx",
        },
        dependencies
      )
    ).rejects.toThrow("El carrito excede el límite permitido");
    expect(sessionsCreated).toBe(0);
  });

  it("expires Stripe and releases Stock when reservation activation fails", async () => {
    const expiredSessions: string[] = [];
    const releasedReservations: string[] = [];

    const dependencies: CheckoutDependencies = {
      ...inventoryDependencies,
      activateInventoryReservation() {
        return Promise.reject(new Error("D1 unavailable"));
      },
      createSession() {
        return Promise.resolve({ id: "cs_test", url: "https://checkout.test" });
      },
      expireSession(sessionId) {
        expiredSessions.push(sessionId);

        return Promise.resolve();
      },
      getShippingPolicy() {
        return Promise.resolve({
          freeShippingMinimumAmount: 0,
          rateAmount: 1000,
        });
      },
      getVariants() {
        return Promise.resolve([
          {
            id: "variant_1",
            kind: "physical",
            name: "A5",
            priceAmount: 25_000,
            productName: "Cuaderno",
            stock: 2,
          },
        ]);
      },
      releaseInventoryReservation(reservationId) {
        releasedReservations.push(reservationId);

        return Promise.resolve();
      },
    };

    await expect(
      startCheckout(
        {
          customerId: "customer_1",
          items: [{ quantity: 1, variantId: "variant_1" }],
          origin: "https://patche.mx",
        },
        dependencies
      )
    ).rejects.toThrow("D1 unavailable");
    expect(expiredSessions).toStrictEqual(["cs_test"]);
    expect(releasedReservations).toStrictEqual(["reservation_1"]);
  });

  it("recovers an ambiguously created Stripe Session with the same key", async () => {
    const idempotencyKeys: (string | undefined)[] = [];
    let attempts = 0;

    const dependencies: CheckoutDependencies = {
      ...inventoryDependencies,
      createSession(_params, options) {
        attempts += 1;
        idempotencyKeys.push(options.idempotencyKey);

        if (attempts === 1) {
          return Promise.reject(new Error("response lost"));
        }

        return Promise.resolve({ id: "cs_recovered", url: null });
      },
      getShippingPolicy() {
        return Promise.resolve({
          freeShippingMinimumAmount: 0,
          rateAmount: 1000,
        });
      },
      getVariants() {
        return Promise.resolve([
          {
            id: "variant_1",
            kind: "physical",
            name: "A5",
            priceAmount: 25_000,
            productName: "Cuaderno",
            stock: 2,
          },
        ]);
      },
    };

    await expect(
      startCheckout(
        {
          customerId: "customer_1",
          items: [{ quantity: 1, variantId: "variant_1" }],
          origin: "https://patche.mx",
        },
        dependencies
      )
    ).resolves.toStrictEqual({ id: "cs_recovered", url: null });
    expect(idempotencyKeys).toStrictEqual([
      "checkout:reservation_1",
      "checkout:reservation_1",
    ]);
  });

  it("keeps Stock reserved when Stripe expiration cannot be confirmed", async () => {
    const releasedReservations: string[] = [];

    const dependencies: CheckoutDependencies = {
      ...inventoryDependencies,
      activateInventoryReservation() {
        return Promise.reject(new Error("D1 unavailable"));
      },
      createSession() {
        return Promise.resolve({ id: "cs_active", url: null });
      },
      expireSession() {
        return Promise.reject(new Error("Stripe unavailable"));
      },
      getShippingPolicy() {
        return Promise.resolve({
          freeShippingMinimumAmount: 0,
          rateAmount: 1000,
        });
      },
      getVariants() {
        return Promise.resolve([
          {
            id: "variant_1",
            kind: "physical",
            name: "A5",
            priceAmount: 25_000,
            productName: "Cuaderno",
            stock: 2,
          },
        ]);
      },
      releaseInventoryReservation(reservationId) {
        releasedReservations.push(reservationId);

        return Promise.resolve();
      },
    };

    await expect(
      startCheckout(
        {
          customerId: "customer_1",
          items: [{ quantity: 1, variantId: "variant_1" }],
          origin: "https://patche.mx",
        },
        dependencies
      )
    ).rejects.toThrow("D1 unavailable");
    expect(releasedReservations).toStrictEqual([]);
  });
});

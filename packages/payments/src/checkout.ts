import type Stripe from "stripe";

import { shippingAmountFor } from "./shipping";
import type { ShippingPolicy } from "./shipping";

const stripeMetadataValueMaxLength = 500;
const stripeCheckoutSeconds = 35 * 60;
const checkoutReservationSeconds = 36 * 60;

export interface CheckoutItem {
  quantity: number;
  variantId: string;
}

export interface CheckoutVariant {
  id: string;
  imageUrl?: string | null;
  kind: "physical" | "digital";
  name: string;
  priceAmount: number;
  productName: string;
  stock: number;
}

export interface CheckoutSessionResult {
  id: string;
  url: string | null;
}

export interface CheckoutDependencies {
  activateInventoryReservation: (
    reservationId: string,
    checkoutSessionId: string
  ) => Promise<void>;
  createSession: (
    params: Stripe.Checkout.SessionCreateParams,
    options: Stripe.RequestOptions
  ) => Promise<CheckoutSessionResult>;
  getShippingPolicy: () => Promise<ShippingPolicy>;
  getVariants: (variantIds: string[]) => Promise<CheckoutVariant[]>;
  releaseInventoryReservation: (reservationId: string) => Promise<void>;
  reserveInventory: (
    customerId: string,
    items: CheckoutItem[],
    expiresAt: Date
  ) => Promise<{ expiresAt: Date; id: string }>;
  expireSession: (checkoutSessionId: string) => Promise<void>;
}

export interface StartCheckoutInput {
  customerId: string;
  items: CheckoutItem[];
  origin: string;
}

async function createSessionWithRecovery(
  dependencies: CheckoutDependencies,
  params: Stripe.Checkout.SessionCreateParams,
  idempotencyKey: string
): Promise<CheckoutSessionResult> {
  try {
    return await dependencies.createSession(params, { idempotencyKey });
  } catch {
    // Repeating the exact request with the same key recovers a Session when
    // Stripe accepted the first request but its response was lost.
    return dependencies.createSession(params, { idempotencyKey });
  }
}

function shippingOption(
  amount: number
): Stripe.Checkout.SessionCreateParams.ShippingOption {
  return {
    shipping_rate_data: {
      display_name: amount === 0 ? "Envío gratis" : "Envío",
      fixed_amount: { amount, currency: "mxn" },
      type: "fixed_amount",
    },
  };
}

export async function startCheckout(
  input: StartCheckoutInput,
  dependencies: CheckoutDependencies
): Promise<CheckoutSessionResult> {
  const metadataItems = JSON.stringify(
    input.items.map((item) => ({
      qty: item.quantity,
      variantId: item.variantId,
    }))
  );

  if (metadataItems.length > stripeMetadataValueMaxLength) {
    throw new Error("El carrito excede el límite permitido");
  }

  const variants = await dependencies.getVariants(
    input.items.map((item) => item.variantId)
  );

  const variantsById = new Map(
    variants.map((variant) => [variant.id, variant] as const)
  );

  const physicalItems: CheckoutItem[] = [];

  function requireVariant(variantId: string) {
    const variant = variantsById.get(variantId);

    if (!variant) {
      throw new Error(`Variant no disponible: ${variantId}`);
    }

    return variant;
  }

  let subtotalAmount = 0;

  for (const item of input.items) {
    const variant = requireVariant(item.variantId);
    subtotalAmount += variant.priceAmount * item.quantity;

    if (variant.kind === "physical") {
      physicalItems.push(item);

      if (variant.stock < item.quantity) {
        throw new Error(`Stock insuficiente para ${variant.id}`);
      }
    }
  }

  const hasPhysicalItem = physicalItems.length > 0;

  const shippingAmount = hasPhysicalItem
    ? shippingAmountFor(await dependencies.getShippingPolicy(), subtotalAmount)
    : 0;

  const stripeExpiresAt = new Date(Date.now() + stripeCheckoutSeconds * 1000);

  const reservationExpiresAt = new Date(
    Date.now() + checkoutReservationSeconds * 1000
  );

  const reservation = hasPhysicalItem
    ? await dependencies.reserveInventory(
        input.customerId,
        physicalItems,
        reservationExpiresAt
      )
    : null;

  const metadata: Stripe.MetadataParam = {
    items: metadataItems,
  };

  let cancelUrl = `${input.origin}/cart`;

  if (reservation) {
    metadata.reservationId = reservation.id;
    cancelUrl = `${input.origin}/cart?checkout=canceled&reservation=${reservation.id}`;
  }

  const sessionParams: Stripe.Checkout.SessionCreateParams = {
    cancel_url: cancelUrl,
    client_reference_id: input.customerId,
    line_items: input.items.map((item) => {
      const variant = requireVariant(item.variantId);

      const productData: Stripe.Checkout.SessionCreateParams.LineItem.PriceData.ProductData =
        {
          name: `${variant.productName} · ${variant.name}`,
        };

      if (variant.imageUrl) {
        productData.images = [variant.imageUrl];
      }

      return {
        metadata: {
          productName: variant.productName,
          variantId: item.variantId,
          variantName: variant.name,
        },
        price_data: {
          currency: "mxn",
          product_data: productData,
          unit_amount: variant.priceAmount,
        },
        quantity: item.quantity,
      };
    }),
    mode: "payment",
    payment_method_types: ["card"],
    success_url: `${input.origin}/dashboard?checkout=success`,
    metadata,
  };

  if (hasPhysicalItem) {
    sessionParams.expires_at = Math.floor(stripeExpiresAt.getTime() / 1000);
    sessionParams.payment_intent_data = {
      metadata: { reservationId: reservation?.id ?? "" },
    };
    sessionParams.shipping_address_collection = { allowed_countries: ["MX"] };
    sessionParams.shipping_options = [shippingOption(shippingAmount)];
  }

  const idempotencyKey = reservation
    ? `checkout:${reservation.id}`
    : `checkout:${input.customerId}:${crypto.randomUUID()}`;

  let session: CheckoutSessionResult | null = null;

  try {
    session = await createSessionWithRecovery(
      dependencies,
      sessionParams,
      idempotencyKey
    );

    if (reservation) {
      await dependencies.activateInventoryReservation(
        reservation.id,
        session.id
      );
    }

    return session;
  } catch (error) {
    if (session && reservation) {
      try {
        await dependencies.expireSession(session.id);
        await dependencies.releaseInventoryReservation(reservation.id);
      } catch {
        // Keep the reservation until its deadline if Stripe expiration cannot
        // be confirmed; releasing it could allow an active Session to oversell.
      }
    }

    throw error;
  }
}

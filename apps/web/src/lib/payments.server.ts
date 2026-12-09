import { createDb } from "@patche/db";
import { product, productMedia, variant } from "@patche/db/schema/catalog";
import { stockMovement } from "@patche/db/schema/inventory";
import {
  checkoutReservation,
  downloadGrant,
  order,
  orderItem,
  stripeEvent,
} from "@patche/db/schema/orders";
import { env } from "@patche/env/server";
import { createStripeClient, startCheckout } from "@patche/payments";
import type {
  CheckoutItem,
  Stripe,
  WebhookStore,
  WebhookTransaction,
} from "@patche/payments";
import { mediaPublicUrl } from "@patche/storage";
import { and, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { nanoid } from "nanoid";
import { z } from "zod";

import {
  activateInventoryReservation,
  reactivateInventoryReservation,
  releaseInventoryReservation,
  releaseInventoryReservationBySession,
  reserveInventory,
} from "@/lib/inventory-reservations.server";
import { readShippingPolicy } from "@/lib/shipping-policy.server";
import { getMediaPublicBaseUrl } from "@/lib/storage.server";

const checkoutMetadataSchema = z.array(
  z.object({
    qty: z.number().int().positive(),
    variantId: z.string().min(1),
  })
);

type Database = ReturnType<typeof createDb>;

type BatchQuery = Parameters<Database["batch"]>[0][number];

function getExpandableId(value: string | { id: string } | null): string | null {
  // Stripe models expandable fields as a documented string-or-object union.
  // oxlint-disable-next-line anti-slop/no-runtime-typeof
  if (typeof value === "string") {
    return value;
  }

  return value?.id ?? null;
}

function readCheckoutItems(session: Stripe.Checkout.Session): CheckoutItem[] {
  const rawItems = session.metadata?.items;

  if (!rawItems) {
    throw new Error("Checkout Session sin Items");
  }

  return checkoutMetadataSchema.parse(JSON.parse(rawItems)).map((item) => ({
    quantity: item.qty,
    variantId: item.variantId,
  }));
}

function getShippingAddress(
  session: Stripe.Checkout.Session
): typeof order.$inferInsert.shippingAddress {
  const details = session.collected_information?.shipping_details;

  if (!details) {
    return null;
  }

  return {
    city: details.address.city,
    country: details.address.country,
    line1: details.address.line1,
    line2: details.address.line2,
    postalCode: details.address.postal_code,
    state: details.address.state,
  };
}

function requireCheckoutSessionData(session: Stripe.Checkout.Session) {
  const customerId = session.client_reference_id;
  const paymentIntentId = getExpandableId(session.payment_intent);

  if (!(customerId && paymentIntentId)) {
    throw new Error("Checkout Session sin Customer o Payment Intent");
  }

  if (session.currency !== "mxn") {
    throw new Error("Checkout Session con moneda inválida");
  }

  return {
    customerId,
    paymentIntentId,
    items: readCheckoutItems(session),
    reservationId: session.metadata?.reservationId ?? null,
  };
}

async function requireActiveReservation(
  db: Database,
  reservationId: string | null,
  sessionId: string,
  customerId: string,
  physicalItems: CheckoutItem[]
): Promise<string | null> {
  if (physicalItems.length === 0) {
    return null;
  }

  if (!reservationId) {
    throw new Error("Checkout físico sin reserva de inventario");
  }

  const reservation = await db
    .select({
      customerId: checkoutReservation.customerId,
      sessionId: checkoutReservation.stripeCheckoutSessionId,
      status: checkoutReservation.status,
    })
    .from(checkoutReservation)
    .where(eq(checkoutReservation.id, reservationId))
    .get();

  if (
    reservation?.customerId !== customerId ||
    reservation?.sessionId !== sessionId
  ) {
    throw new Error("Reserva de inventario inválida");
  }

  const reserved = await db
    .select({
      quantity: stockMovement.quantity,
      variantId: stockMovement.variantId,
    })
    .from(stockMovement)
    .where(
      and(
        eq(stockMovement.reservationId, reservationId),
        eq(stockMovement.reason, "reserved")
      )
    );

  const reservedByVariant = new Map(
    reserved.map(
      (movement) => [movement.variantId, -movement.quantity] as const
    )
  );

  const matches =
    reservedByVariant.size === physicalItems.length &&
    physicalItems.every(
      (item) => reservedByVariant.get(item.variantId) === item.quantity
    );

  if (!matches) {
    throw new Error("La reserva no coincide con el Checkout");
  }

  if (reservation.status === "released") {
    await reactivateInventoryReservation(reservationId, sessionId);
  } else if (reservation.status !== "active") {
    throw new Error("Reserva de inventario inválida");
  }

  return reservationId;
}

async function loadOrderVariants(db: Database, items: CheckoutItem[]) {
  const variants = await db
    .select({
      id: variant.id,
      kind: variant.kind,
      name: variant.name,
      productName: product.name,
    })
    .from(variant)
    .innerJoin(product, eq(variant.productId, product.id))
    .where(
      inArray(
        variant.id,
        items.map((item) => item.variantId)
      )
    );

  const variantsById = new Map(
    variants.map((entry) => [entry.id, entry] as const)
  );

  if (variantsById.size !== items.length) {
    throw new Error("Checkout Session contiene Variants desconocidas");
  }

  return { variants, variantsById };
}

interface PurchasedLineItem {
  productName: string | null;
  unitAmount: number;
  variantName: string | null;
}

async function loadPurchasedLineItems(
  stripe: Stripe,
  sessionId: string,
  items: CheckoutItem[]
) {
  const response = await stripe.checkout.sessions.listLineItems(sessionId, {
    limit: 100,
  });

  const expectedItems = new Map(
    items.map((item) => [item.variantId, item] as const)
  );

  const purchasedItems = new Map<string, PurchasedLineItem>();

  for (const lineItem of response.data) {
    const variantId = lineItem.metadata?.variantId;

    if (!variantId) {
      throw new Error("Checkout Session contiene una Line Item sin Variant");
    }

    const expectedItem = expectedItems.get(variantId);

    if (!(expectedItem && lineItem.price)) {
      throw new Error("Checkout Session contiene una Line Item inválida");
    }

    const unitAmount = lineItem.price.unit_amount;

    if (
      lineItem.quantity !== expectedItem.quantity ||
      lineItem.currency !== "mxn" ||
      unitAmount === null ||
      !Number.isInteger(unitAmount)
    ) {
      throw new Error("Checkout Session no coincide con sus Items");
    }

    if (purchasedItems.has(variantId)) {
      throw new Error(`Checkout Session repite la Variant: ${variantId}`);
    }

    purchasedItems.set(variantId, {
      productName: lineItem.metadata?.productName || null,
      variantName: lineItem.metadata?.variantName || null,
      unitAmount,
    });
  }

  if (purchasedItems.size !== items.length) {
    throw new Error("Checkout Session no contiene todas sus Items");
  }

  return purchasedItems;
}

function queueOrderRecord(
  db: Database,
  queries: BatchQuery[],
  session: Stripe.Checkout.Session,
  customerId: string,
  paymentIntentId: string,
  onlyDigital: boolean,
  reservationId: string | null
) {
  const paymentStatus =
    session.payment_status === "paid" ? "succeeded" : "pending";

  const orderId = nanoid();
  queries.push(
    db.insert(order).values({
      customerId,
      paymentStatus,
      reservationId,
      currency: "mxn",
      fulfillmentStatus:
        onlyDigital && paymentStatus === "succeeded"
          ? "delivered"
          : "unfulfilled",
      id: orderId,
      paymentMethodType: session.payment_method_types?.[0] ?? null,
      shippingAddress: getShippingAddress(session),
      shippingAmount: session.total_details?.amount_shipping ?? 0,
      shippingName:
        session.collected_information?.shipping_details?.name ?? null,
      stripeCheckoutSessionId: session.id,
      stripeCustomerId: getExpandableId(session.customer),
      stripePaymentIntentId: paymentIntentId,
      subtotalAmount: session.amount_subtotal ?? 0,
      totalAmount: session.amount_total ?? 0,
    })
  );

  return orderId;
}

function queueOrderEffects(
  db: Database,
  queries: BatchQuery[],
  orderId: string,
  customerId: string,
  items: CheckoutItem[],
  variantsById: Awaited<ReturnType<typeof loadOrderVariants>>["variantsById"],
  purchasedItems: Awaited<ReturnType<typeof loadPurchasedLineItems>>
) {
  const itemValues = items.map((item) => {
    const itemVariant = variantsById.get(item.variantId);
    const purchasedItem = purchasedItems.get(item.variantId);

    if (!(itemVariant && purchasedItem)) {
      throw new Error(`Variant desconocida: ${item.variantId}`);
    }

    return {
      orderId,
      id: nanoid(),
      kind: itemVariant.kind,
      productName: purchasedItem.productName || itemVariant.productName,
      quantity: item.quantity,
      unitAmount: purchasedItem.unitAmount,
      variantId: itemVariant.id,
      variantName: purchasedItem.variantName || itemVariant.name,
    };
  });

  const itemIdsByVariant = new Map(
    itemValues.map((item) => [item.variantId, item.id] as const)
  );

  const digitalGrants: (typeof downloadGrant.$inferInsert)[] = [];

  for (const item of itemValues) {
    if (item.kind === "physical") {
      continue;
    }

    const orderItemId = itemIdsByVariant.get(item.variantId);

    if (!orderItemId) {
      throw new Error("No se pudo relacionar el Download Grant");
    }

    digitalGrants.push({
      customerId,
      orderItemId,
      variantId: item.variantId,
    });
  }

  queries.push(db.insert(orderItem).values(itemValues));

  if (digitalGrants.length > 0) {
    queries.push(db.insert(downloadGrant).values(digitalGrants));
  }
}

async function createOrderFromSession(
  db: Database,
  queries: BatchQuery[],
  session: Stripe.Checkout.Session,
  stripe: Stripe
) {
  const existingOrder = await db
    .select({ id: order.id })
    .from(order)
    .where(eq(order.stripeCheckoutSessionId, session.id))
    .get();

  if (existingOrder) {
    return;
  }

  const { customerId, items, paymentIntentId, reservationId } =
    requireCheckoutSessionData(session);

  const [{ variants, variantsById }, purchasedItems] = await Promise.all([
    loadOrderVariants(db, items),
    loadPurchasedLineItems(stripe, session.id, items),
  ]);

  const physicalItems = items.filter(
    (item) => variantsById.get(item.variantId)?.kind === "physical"
  );

  const activeReservationId = await requireActiveReservation(
    db,
    reservationId,
    session.id,
    customerId,
    physicalItems
  );

  const orderId = queueOrderRecord(
    db,
    queries,
    session,
    customerId,
    paymentIntentId,
    variants.every((entry) => entry.kind === "digital"),
    activeReservationId
  );

  queueOrderEffects(
    db,
    queries,
    orderId,
    customerId,
    items,
    variantsById,
    purchasedItems
  );
}

function createWebhookTransaction(
  db: Database,
  queries: BatchQuery[],
  stripe: Stripe
): WebhookTransaction {
  return {
    async createOrder(session) {
      await createOrderFromSession(db, queries, session, stripe);
    },
    async markPaymentFailed(paymentIntentId, reservationId) {
      const matchingOrder = await db
        .select({ id: order.id })
        .from(order)
        .where(eq(order.stripePaymentIntentId, paymentIntentId))
        .get();

      if (!matchingOrder) {
        if (reservationId) {
          const reservation = await db
            .select({ sessionId: checkoutReservation.stripeCheckoutSessionId })
            .from(checkoutReservation)
            .where(eq(checkoutReservation.id, reservationId))
            .get();

          if (reservation?.sessionId) {
            try {
              await stripe.checkout.sessions.expire(reservation.sessionId);
            } catch {
              // A still-active Session must retain its reservation. The
              // expiration cleanup will release it after Stripe's deadline.
              return;
            }
          }

          await releaseInventoryReservation(reservationId);

          return;
        }

        throw new Error("Order pendiente para Payment Intent fallido");
      }

      queries.push(
        db
          .update(order)
          .set({ paymentStatus: "failed" })
          .where(
            and(
              eq(order.id, matchingOrder.id),
              ne(order.paymentStatus, "refund_pending"),
              ne(order.paymentStatus, "refunded")
            )
          )
      );
    },
    async markRefunded(paymentIntentId) {
      const matchingOrder = await db
        .select({ id: order.id })
        .from(order)
        .where(eq(order.stripePaymentIntentId, paymentIntentId))
        .get();

      if (!matchingOrder) {
        throw new Error("Order pendiente para Charge reembolsado");
      }

      queries.push(
        db
          .update(order)
          .set({ paymentStatus: "refunded" })
          .where(eq(order.id, matchingOrder.id))
      );

      const itemIds = await db
        .select({ id: orderItem.id })
        .from(orderItem)
        .where(eq(orderItem.orderId, matchingOrder.id));

      if (itemIds.length === 0) {
        return;
      }

      queries.push(
        db
          .update(downloadGrant)
          .set({ revokedAt: new Date() })
          .where(
            and(
              inArray(
                downloadGrant.orderItemId,
                itemIds.map((item) => item.id)
              ),
              isNull(downloadGrant.revokedAt)
            )
          )
      );
    },
    async releaseCheckoutSession(checkoutSessionId) {
      await releaseInventoryReservationBySession(checkoutSessionId);
    },
  };
}

export function getStripeClient(): Stripe {
  return createStripeClient(env.STRIPE_SECRET_KEY);
}

export function createWebhookStore(): WebhookStore {
  const db = createDb();
  const stripe = getStripeClient();

  return {
    async runOnce(eventId, eventType, effect) {
      const existingEvent = await db
        .select({ id: stripeEvent.id })
        .from(stripeEvent)
        .where(eq(stripeEvent.id, eventId))
        .get();

      if (existingEvent) {
        return false;
      }

      const queries: BatchQuery[] = [];
      await effect(createWebhookTransaction(db, queries, stripe));

      const eventQuery = db
        .insert(stripeEvent)
        .values({ id: eventId, type: eventType });

      // SAFETY: eventQuery guarantees the tuple has the first item required by db.batch.
      const batch = [eventQuery, ...queries] as [BatchQuery, ...BatchQuery[]];

      try {
        await db.batch(batch);

        return true;
      } catch (error) {
        const concurrentlyProcessed = await db
          .select({ id: stripeEvent.id })
          .from(stripeEvent)
          .where(eq(stripeEvent.id, eventId))
          .get();

        if (concurrentlyProcessed) {
          return false;
        }

        throw error;
      }
    },
  };
}

export async function startCustomerCheckout(
  customerId: string,
  items: CheckoutItem[]
) {
  const db = createDb();
  const stripe = getStripeClient();

  return await startCheckout(
    {
      customerId,
      items,
      origin: env.BETTER_AUTH_URL,
    },
    {
      createSession: (params, options) =>
        stripe.checkout.sessions.create(params, options),
      async expireSession(sessionId) {
        await stripe.checkout.sessions.expire(sessionId);
      },
      getShippingPolicy: () => readShippingPolicy(db),
      async getVariants(variantIds) {
        if (variantIds.length === 0) {
          return [];
        }

        const mediaBaseUrl = getMediaPublicBaseUrl();

        const variants = await db
          .select({
            id: variant.id,
            imageKey: sql<string | null>`(
              select ${productMedia.r2Key}
              from ${productMedia}
              where ${productMedia.productId} = ${product.id}
              order by ${productMedia.sort} asc, ${productMedia.id} asc
              limit 1
            )`,
            kind: variant.kind,
            name: variant.name,
            priceAmount: variant.priceAmount,
            productName: product.name,
            stock: sql<number>`coalesce(sum(${stockMovement.quantity}), 0)`,
          })
          .from(variant)
          .innerJoin(product, eq(variant.productId, product.id))
          .leftJoin(stockMovement, eq(stockMovement.variantId, variant.id))
          .where(
            and(
              inArray(variant.id, variantIds),
              eq(product.status, "active"),
              isNull(variant.archivedAt)
            )
          )
          .groupBy(variant.id);

        return variants.map(({ imageKey, ...item }) => ({
          ...item,
          imageUrl: imageKey ? mediaPublicUrl(mediaBaseUrl, imageKey) : null,
        }));
      },
      activateInventoryReservation,
      releaseInventoryReservation,
      reserveInventory,
    }
  );
}

export async function cancelCustomerCheckoutReservation(
  customerId: string,
  reservationId: string
): Promise<void> {
  const db = createDb();

  const reservation = await db
    .select()
    .from(checkoutReservation)
    .where(
      and(
        eq(checkoutReservation.id, reservationId),
        eq(checkoutReservation.customerId, customerId)
      )
    )
    .get();

  if (
    reservation?.status !== "active" ||
    !reservation.stripeCheckoutSessionId
  ) {
    return;
  }

  const stripe = getStripeClient();

  const session = await stripe.checkout.sessions.retrieve(
    reservation.stripeCheckoutSessionId
  );

  if (session.status === "open") {
    await stripe.checkout.sessions.expire(session.id);
  }

  if (session.status === "open" || session.status === "expired") {
    await releaseInventoryReservation(reservationId);
  }
}

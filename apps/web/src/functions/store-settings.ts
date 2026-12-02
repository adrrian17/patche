import { createDb } from "@patche/db";
import { storeSetting } from "@patche/db/schema/settings";
import { createServerFn } from "@tanstack/react-start";
import { sql } from "drizzle-orm";
import { z } from "zod";

import {
  freeShippingMinimumKey,
  readShippingPolicy,
  shippingRateKey,
} from "@/lib/shipping-policy.server";
import { adminMiddleware } from "@/middleware/admin";

const amountSchema = z.number().int().min(0).max(100_000_000);

function upsertAmount(
  db: ReturnType<typeof createDb>,
  key: string,
  amount: number
) {
  return db
    .insert(storeSetting)
    .values({ key, value: String(amount) })
    .onConflictDoUpdate({
      set: { value: sql`excluded.value` },
      target: storeSetting.key,
    });
}

export const getStoreSettings = createServerFn({ method: "GET" })
  .middleware([adminMiddleware])
  .handler(async () => {
    const policy = await readShippingPolicy(createDb());

    return {
      freeShippingMinimumAmount: policy.freeShippingMinimumAmount,
      shippingRateAmount: policy.rateAmount,
    };
  });

export const updateShippingPolicy = createServerFn({ method: "POST" })
  .middleware([adminMiddleware])
  .validator(
    z.object({
      freeShippingMinimumAmount: amountSchema,
      shippingRateAmount: amountSchema,
    })
  )
  .handler(async ({ data }) => {
    const db = createDb();

    await db.batch([
      upsertAmount(db, shippingRateKey, data.shippingRateAmount),
      upsertAmount(db, freeShippingMinimumKey, data.freeShippingMinimumAmount),
    ]);

    return data;
  });

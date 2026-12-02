import type { createDb } from "@patche/db";
import { storeSetting } from "@patche/db/schema/settings";
import type { ShippingPolicy } from "@patche/payments/shipping";
import { inArray } from "drizzle-orm";

export const shippingRateKey = "shipping_rate_amount";
export const freeShippingMinimumKey = "free_shipping_minimum_amount";

function readAmount(value: string | undefined, label: string) {
  const amount = Number(value ?? 0);

  if (!(Number.isInteger(amount) && amount >= 0)) {
    throw new Error(`${label} inválido`);
  }

  return amount;
}

export async function readShippingPolicy(
  db: ReturnType<typeof createDb>
): Promise<ShippingPolicy> {
  const rows = await db
    .select({ key: storeSetting.key, value: storeSetting.value })
    .from(storeSetting)
    .where(
      inArray(storeSetting.key, [shippingRateKey, freeShippingMinimumKey])
    );

  const values = new Map(rows.map((row) => [row.key, row.value] as const));

  return {
    freeShippingMinimumAmount: readAmount(
      values.get(freeShippingMinimumKey),
      "Free Shipping Minimum"
    ),
    rateAmount: readAmount(values.get(shippingRateKey), "Shipping Rate"),
  };
}

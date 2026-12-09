import { createDb } from "@patche/db";
import { product, variant } from "@patche/db/schema/catalog";
import { stockMovement } from "@patche/db/schema/inventory";
import { createServerFn } from "@tanstack/react-start";
import { and, eq, isNull, sql } from "drizzle-orm";

import { adminMiddleware } from "@/middleware/admin";

export const getAdminDashboard = createServerFn({ method: "GET" })
  .middleware([adminMiddleware])
  .handler(async () => {
    const db = createDb();

    // Today's figures and the "Por preparar" count come from the Orders list
    // on the client, so they follow the admin's local day and the list filters.
    const lowStockVariants = await db
      .select({
        id: variant.id,
        lowStockThreshold: variant.lowStockThreshold,
        productName: product.name,
        sku: variant.sku,
        stock: sql<number>`coalesce(sum(${stockMovement.quantity}), 0)`,
        variantName: variant.name,
      })
      .from(variant)
      .innerJoin(product, eq(variant.productId, product.id))
      .leftJoin(stockMovement, eq(stockMovement.variantId, variant.id))
      .where(and(eq(variant.kind, "physical"), isNull(variant.archivedAt)))
      .groupBy(variant.id, product.name)
      .having(
        sql`coalesce(sum(${stockMovement.quantity}), 0) <= ${variant.lowStockThreshold}`
      );

    return { lowStockVariants };
  });

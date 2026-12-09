import type { createDb } from "@patche/db";
import { product, productMedia, variant } from "@patche/db/schema/catalog";
import { mediaPublicUrl } from "@patche/storage";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";

import { getMediaPublicBaseUrl } from "@/lib/storage.server";

export interface OrderItemImage {
  alt: string;
  url: string;
}

// D1 caps bound parameters per statement at 100, so long id lists go in batches.
const idBatchSize = 90;

type Db = ReturnType<typeof createDb>;

export async function inBatches<T>(
  ids: string[],
  load: (batch: string[]) => Promise<T[]>
) {
  const batches: string[][] = [];

  for (let start = 0; start < ids.length; start += idBatchSize) {
    batches.push(ids.slice(start, start + idBatchSize));
  }

  const results = await Promise.all(batches.map(load));

  return results.flat();
}

// First image and storefront slug of each purchased Variant's Product, for display only.
export async function loadVariantProducts(db: Db, variantIds: string[]) {
  const result = new Map<
    string,
    {
      image: OrderItemImage | null;
      productId: string;
      productSlug: string | null;
    }
  >();

  if (variantIds.length === 0) {
    return result;
  }

  const rows = await inBatches(variantIds, (batch) =>
    db
      .select({
        productId: product.id,
        slug: product.slug,
        status: product.status,
        variantId: variant.id,
      })
      .from(variant)
      .innerJoin(product, eq(variant.productId, product.id))
      .where(inArray(variant.id, batch))
  );

  const productIds = [...new Set(rows.map((row) => row.productId))];

  // The storefront page 404s for a Product with every Variant archived, so only link the rest.
  const [media, listed] = await Promise.all([
    inBatches(productIds, (batch) =>
      db
        .select({
          alt: productMedia.alt,
          productId: productMedia.productId,
          r2Key: productMedia.r2Key,
        })
        .from(productMedia)
        .where(inArray(productMedia.productId, batch))
        .orderBy(asc(productMedia.sort), asc(productMedia.id))
    ),
    inBatches(productIds, (batch) =>
      db
        .selectDistinct({ productId: variant.productId })
        .from(variant)
        .where(
          and(inArray(variant.productId, batch), isNull(variant.archivedAt))
        )
    ),
  ]);

  const listedIds = new Set(listed.map(({ productId }) => productId));
  const baseUrl = getMediaPublicBaseUrl();
  const images = new Map<string, OrderItemImage>();

  for (const item of media) {
    if (!images.has(item.productId)) {
      images.set(item.productId, {
        alt: item.alt,
        url: mediaPublicUrl(baseUrl, item.r2Key),
      });
    }
  }

  for (const row of rows) {
    result.set(row.variantId, {
      image: images.get(row.productId) ?? null,
      productId: row.productId,
      productSlug:
        row.status === "active" && listedIds.has(row.productId)
          ? row.slug
          : null,
    });
  }

  return result;
}

import type { ShippingOffer } from "@patche/payments/shipping";

import { getShippingOffer, listStoreCategories } from "@/functions/storefront";
import type { StoreCategory } from "@/functions/storefront";

interface StoreChrome {
  categories: StoreCategory[];
  shippingOffer: ShippingOffer | null;
}

// Header links and shipping copy are optional; a failure must never take the
// page down.
export async function loadStoreChrome(): Promise<StoreChrome> {
  const [categories, shippingOffer] = await Promise.all([
    listStoreCategories().catch((): StoreCategory[] => []),
    getShippingOffer().catch(() => null),
  ]);

  return { categories, shippingOffer };
}

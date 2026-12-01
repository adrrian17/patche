// Pure on purpose: the storefront cart imports this module in the browser, so
// it must never import Stripe or any other server package.

export interface ShippingPolicy {
  // Minimum order subtotal in cents at or above which shipping is free. 0 turns it off.
  freeShippingMinimumAmount: number;
  // Flat Shipping Rate in cents.
  rateAmount: number;
}

export function shippingAmountFor(
  policy: ShippingPolicy,
  subtotalAmount: number
): number {
  const free =
    policy.freeShippingMinimumAmount > 0 &&
    subtotalAmount >= policy.freeShippingMinimumAmount;

  return free ? 0 : policy.rateAmount;
}

// What the storefront promises about shipping, before any cart exists.
export type ShippingOffer =
  | { kind: "free" }
  | { kind: "freeFrom"; minimumAmount: number }
  | { kind: "flat"; rateAmount: number };

export function shippingOffer(policy: ShippingPolicy): ShippingOffer {
  if (policy.rateAmount === 0) {
    return { kind: "free" };
  }

  if (policy.freeShippingMinimumAmount > 0) {
    return {
      kind: "freeFrom",
      minimumAmount: policy.freeShippingMinimumAmount,
    };
  }

  return { kind: "flat", rateAmount: policy.rateAmount };
}

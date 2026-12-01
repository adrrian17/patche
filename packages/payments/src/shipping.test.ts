import { describe, expect, it } from "vite-plus/test";

import { shippingOffer } from "./shipping";

describe(shippingOffer, () => {
  it("offers free shipping on every order when the Shipping Rate is zero", () => {
    expect(
      shippingOffer({ freeShippingMinimumAmount: 100_000, rateAmount: 0 })
    ).toStrictEqual({ kind: "free" });
  });

  it("offers free shipping from the minimum when one is set", () => {
    expect(
      shippingOffer({ freeShippingMinimumAmount: 100_000, rateAmount: 9900 })
    ).toStrictEqual({ kind: "freeFrom", minimumAmount: 100_000 });
  });

  it("offers only the flat rate when the minimum is off", () => {
    expect(
      shippingOffer({ freeShippingMinimumAmount: 0, rateAmount: 9900 })
    ).toStrictEqual({ kind: "flat", rateAmount: 9900 });
  });
});

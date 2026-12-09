import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";

import {
  clearCheckoutItems,
  consumeCheckoutItems,
  rememberCheckoutItems,
} from "./cart";

describe("checkout cart items", () => {
  let storage: Map<string, string>;

  beforeEach(() => {
    storage = new Map();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  it("preserves an item added in another tab during checkout", () => {
    rememberCheckoutItems([{ variantId: "purchased", quantity: 1 }]);
    localStorage.setItem(
      "patche.cart",
      JSON.stringify([
        { variantId: "purchased", quantity: 1 },
        { variantId: "later", quantity: 2 },
      ])
    );

    consumeCheckoutItems();

    expect(
      JSON.parse(localStorage.getItem("patche.cart") ?? "null")
    ).toStrictEqual([{ variantId: "later", quantity: 2 }]);
    expect(localStorage.getItem("patche.checkout.items")).toBeNull();
  });

  it("subtracts only the purchased quantity from a variant added during checkout", () => {
    rememberCheckoutItems([{ variantId: "same", quantity: 2 }]);
    localStorage.setItem(
      "patche.cart",
      JSON.stringify([{ variantId: "same", quantity: 5 }])
    );

    consumeCheckoutItems();

    expect(
      JSON.parse(localStorage.getItem("patche.cart") ?? "null")
    ).toStrictEqual([{ variantId: "same", quantity: 3 }]);
  });

  it("clears the cart when no checkout snapshot exists", () => {
    localStorage.setItem(
      "patche.cart",
      JSON.stringify([{ variantId: "old", quantity: 1 }])
    );

    consumeCheckoutItems();

    expect(
      JSON.parse(localStorage.getItem("patche.cart") ?? "null")
    ).toStrictEqual([]);
  });

  it("clears the checkout snapshot without changing the cart", () => {
    const cart = JSON.stringify([{ variantId: "kept", quantity: 1 }]);
    localStorage.setItem("patche.cart", cart);
    rememberCheckoutItems([{ variantId: "kept", quantity: 1 }]);

    clearCheckoutItems();

    expect(localStorage.getItem("patche.checkout.items")).toBeNull();
    expect(localStorage.getItem("patche.cart")).toBe(cart);
  });
});

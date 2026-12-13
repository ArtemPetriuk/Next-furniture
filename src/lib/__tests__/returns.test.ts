import { describe, expect, it } from "vitest";
import type { DeliveryMethod } from "@/lib/delivery";
import { MONTAGE_PRICE, buildOrderSnapshot } from "@/lib/order-summary";
import {
  ReturnError,
  isReturnWindowOpen,
  quoteReturn,
  returnDeadline,
} from "@/lib/returns";
import { cartLine } from "./fixtures";

// Zamówienie: rząd 0 — sofa 800 zł × 1, rząd 1 — krzesło 200 zł × 2
// (meble 1200 zł, więc kurier kosztuje 99 zł)
const makeOrder = (delivery: DeliveryMethod = "COURIER", montage = false) => {
  const { items, totalAmount } = buildOrderSnapshot(
    [
      cartLine({ id: 1, name: "Sofa", price: 800 }),
      cartLine({ id: 2, name: "Krzesło", price: 200, quantity: 2 }),
    ],
    { montage, delivery },
  );
  return {
    status: "DELIVERED",
    deliveredAt: new Date("2026-12-01T10:00:00Z"),
    items,
    totalAmount,
  };
};

describe("return window", () => {
  const order = makeOrder();

  it("is open for 14 days after delivery, inclusive", () => {
    expect(returnDeadline(order)?.toISOString()).toBe("2026-12-15T10:00:00.000Z");
    expect(isReturnWindowOpen(order, new Date("2026-12-15T10:00:00Z"))).toBe(true);
    expect(isReturnWindowOpen(order, new Date("2026-12-15T10:01:00Z"))).toBe(false);
  });

  it("is closed until the order is delivered", () => {
    expect(
      isReturnWindowOpen({ ...order, status: "SUCCEEDED" }, new Date("2026-12-02")),
    ).toBe(false);
    expect(
      isReturnWindowOpen({ ...order, deliveredAt: null }, new Date("2026-12-02")),
    ).toBe(false);
  });
});

describe("quoteReturn", () => {
  it("partial return refunds the items only, not the delivery", () => {
    const quote = quoteReturn(makeOrder(), [], [{ lineIndex: 1, quantity: 1 }]);
    expect(quote).toMatchObject({
      itemsAmount: 200,
      deliveryRefund: 0,
      amount: 200,
      isFullReturn: false,
    });
  });

  it("full return also refunds the courier delivery", () => {
    const quote = quoteReturn(makeOrder(), [], [
      { lineIndex: 0, quantity: 1 },
      { lineIndex: 1, quantity: 2 },
    ]);
    expect(quote).toMatchObject({
      itemsAmount: 1200,
      deliveryRefund: 99,
      amount: 1299,
      isFullReturn: true,
    });
  });

  it("refunds delivery only up to the courier price (carry-in costs more)", () => {
    const quote = quoteReturn(makeOrder("CARRY_IN"), [], [
      { lineIndex: 0, quantity: 1 },
      { lineIndex: 1, quantity: 2 },
    ]);
    expect(quote.deliveryRefund).toBe(99);
  });

  it("never refunds montage", () => {
    const order = makeOrder("COURIER", true);
    expect(order.totalAmount).toBe(1200 + MONTAGE_PRICE + 99);
    const quote = quoteReturn(order, [], [
      { lineIndex: 0, quantity: 1 },
      { lineIndex: 1, quantity: 2 },
    ]);
    expect(quote.amount).toBe(1299);
  });

  it("the last item of an order counts as a full return", () => {
    const earlier = [{ status: "REQUESTED" as const, items: [{ lineIndex: 1, quantity: 2 }] }];
    const quote = quoteReturn(makeOrder(), earlier, [{ lineIndex: 0, quantity: 1 }]);
    expect(quote).toMatchObject({ isFullReturn: true, amount: 800 + 99 });
  });

  it("items already claimed cannot be returned twice", () => {
    const earlier = [{ status: "ACCEPTED" as const, items: [{ lineIndex: 1, quantity: 2 }] }];
    expect(() =>
      quoteReturn(makeOrder(), earlier, [{ lineIndex: 1, quantity: 1 }]),
    ).toThrow("Krzesło: można zwrócić najwyżej 0 szt.");
  });

  it("a rejected return frees the items again", () => {
    const earlier = [{ status: "REJECTED" as const, items: [{ lineIndex: 1, quantity: 2 }] }];
    const quote = quoteReturn(makeOrder(), earlier, [{ lineIndex: 1, quantity: 2 }]);
    expect(quote.itemsAmount).toBe(400);
  });

  it("rejects more pieces than were bought", () => {
    expect(() =>
      quoteReturn(makeOrder(), [], [{ lineIndex: 1, quantity: 3 }]),
    ).toThrow(ReturnError);
  });

  it("rejects lines that are not products (e.g. the delivery line)", () => {
    expect(() =>
      quoteReturn(makeOrder(), [], [{ lineIndex: 2, quantity: 1 }]),
    ).toThrow("Nie znaleziono produktu w zamówieniu");
  });

  it("requires at least one product with a positive quantity", () => {
    expect(() => quoteReturn(makeOrder(), [], [])).toThrow(
      "Wybierz co najmniej jeden produkt do zwrotu",
    );
    expect(() =>
      quoteReturn(makeOrder(), [], [{ lineIndex: 0, quantity: 0 }]),
    ).toThrow(ReturnError);
  });
});

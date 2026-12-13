import { describe, expect, it } from "vitest";
import {
  MONTAGE_PRICE,
  buildOrderSnapshot,
  deliveryRow,
  formatPLN,
  parseOrderSummary,
  pluralizeProducts,
} from "@/lib/order-summary";
import { cartLine } from "./fixtures";

describe("buildOrderSnapshot", () => {
  it("prices a line as (variant + additions) × quantity", () => {
    const { items, totalAmount } = buildOrderSnapshot(
      [
        cartLine({
          price: 1000,
          quantity: 2,
          additions: [{ id: 1, name: "Poduszki", price: 150 }],
        }),
      ],
      { montage: false, delivery: "PICKUP" },
    );
    const product = items[0];
    expect(product.kind).toBe("product");
    if (product.kind !== "product") return;
    expect(product.basePrice).toBe(1000);
    expect(product.unitPrice).toBe(1150);
    expect(product.lineTotal).toBe(2300);
    expect(totalAmount).toBe(2300);
  });

  it("adds montage and delivery as service lines that sum to the total", () => {
    const { items, totalAmount } = buildOrderSnapshot(
      [cartLine({ price: 800 })],
      { montage: true, delivery: "COURIER" },
    );
    const services = items.filter((i) => i.kind === "service");
    expect(services.map((s) => s.kind === "service" && s.code)).toEqual([
      "MONTAGE",
      "DELIVERY",
    ]);
    expect(totalAmount).toBe(800 + MONTAGE_PRICE + 99);
    expect(totalAmount).toBe(items.reduce((sum, i) => sum + i.lineTotal, 0));
  });

  it("free-delivery threshold counts furniture only, not montage", () => {
    // 1600 zł mebli + 499 zł montażu = 2099 zł, ale dostawa wciąż płatna
    const { items } = buildOrderSnapshot([cartLine({ price: 1600 })], {
      montage: true,
      delivery: "COURIER",
    });
    const delivery = items.find(
      (i) => i.kind === "service" && i.code === "DELIVERY",
    );
    expect(delivery?.lineTotal).toBe(99);
  });

  it("keeps a free delivery line so the chosen method is visible", () => {
    const { items } = buildOrderSnapshot([cartLine({ price: 2500 })], {
      montage: false,
      delivery: "COURIER",
    });
    const delivery = items.at(-1);
    expect(delivery).toMatchObject({
      kind: "service",
      code: "DELIVERY",
      method: "COURIER",
      lineTotal: 0,
    });
  });

  it("stores the photo of the colour that was bought", () => {
    const { items } = buildOrderSnapshot(
      [
        cartLine({
          price: 500,
          color: { id: 7, name: "Grafit", hex: "#333333" },
          colorImages: [{ colorId: 7, imageUrl: "/images/sofa-grafit.webp" }],
        }),
      ],
      { montage: false, delivery: "PICKUP" },
    );
    expect(items[0]).toMatchObject({ imageUrl: "/images/sofa-grafit.webp" });
  });
});

describe("parseOrderSummary", () => {
  it("reads back a new order without any correction", () => {
    const order = buildOrderSnapshot(
      [cartLine({ price: 1200, quantity: 2 }), cartLine({ id: 2, price: 300 })],
      { montage: true, delivery: "CARRY_IN" },
    );
    const summary = parseOrderSummary({
      items: order.items,
      totalAmount: order.totalAmount,
    });

    expect(summary.isLegacy).toBe(false);
    expect(summary.lines).toHaveLength(2);
    expect(summary.unitsCount).toBe(3);
    expect(summary.itemsSubtotal).toBe(2700);
    expect(summary.delivery).toEqual({
      method: "CARRY_IN",
      name: "Dostawa z wniesieniem",
      amount: 199,
    });
    expect(summary.charges).toEqual([
      expect.objectContaining({ code: "MONTAGE", amount: MONTAGE_PRICE }),
    ]);
    expect(summary.total).toBe(2700 + MONTAGE_PRICE + 199);
  });

  it("old orders: a 499 zł gap is shown as montage", () => {
    const summary = parseOrderSummary({
      items: [{ price: 1000, quantity: 1, productItem: { id: 1 } }],
      totalAmount: 1000 + MONTAGE_PRICE,
    });
    expect(summary.isLegacy).toBe(true);
    expect(summary.hasMontage).toBe(true);
    expect(summary.charges[0]).toMatchObject({ inferred: true });
  });

  it("old orders: any other gap becomes a correction so the list adds up", () => {
    const summary = parseOrderSummary({
      items: [{ price: 1000, quantity: 1, productItem: { id: 1 } }],
      totalAmount: 950,
    });
    expect(summary.charges).toEqual([
      expect.objectContaining({ code: "ADJUSTMENT", amount: -50 }),
    ]);
  });

  it("old orders: price already includes additions", () => {
    const summary = parseOrderSummary({
      items: [
        {
          price: 1150,
          quantity: 1,
          additionally: [{ name: "Poduszki", price: 150 }],
          productItem: { id: 1 },
        },
      ],
      totalAmount: 1150,
    });
    expect(summary.lines[0]).toMatchObject({ basePrice: 1000, unitPrice: 1150 });
  });

  it("accepts items saved as a JSON string", () => {
    const summary = parseOrderSummary({
      items: JSON.stringify([{ price: 200, quantity: 3, productItem: { id: 4 } }]),
      totalAmount: 600,
    });
    expect(summary.lines[0].lineTotal).toBe(600);
    expect(summary.charges).toEqual([]);
  });

  it("broken data gives an empty order instead of crashing", () => {
    expect(parseOrderSummary({ items: "{oops", totalAmount: 0 }).lines).toEqual(
      [],
    );
  });
});

describe("formatting", () => {
  it("formats złoty like Polish shops do", () => {
    expect(formatPLN(3499)).toBe("3499 zł");
    expect(formatPLN(12499)).toBe("12\u00a0499 zł");
  });

  it("delivery row says Gratis when it is free or missing", () => {
    const paid = parseOrderSummary(
      buildOrderSnapshot([cartLine({ price: 100 })], {
        montage: false,
        delivery: "COURIER",
      }),
    );
    expect(deliveryRow(paid)).toMatchObject({ value: "99 zł", free: false });

    const legacy = parseOrderSummary({ items: [], totalAmount: 0 });
    expect(deliveryRow(legacy)).toMatchObject({ value: "Gratis", free: true });
  });

  it.each([
    [1, "1 produkt"],
    [2, "2 produkty"],
    [4, "4 produkty"],
    [5, "5 produktów"],
    [12, "12 produktów"],
    [14, "14 produktów"],
    [22, "22 produkty"],
    [25, "25 produktów"],
    [112, "112 produktów"],
  ])("pluralizes %i as „%s”", (n, expected) => {
    expect(pluralizeProducts(n)).toBe(expected);
  });
});

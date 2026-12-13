import { describe, expect, it } from "vitest";
import { orderStockLines } from "@/lib/order-status";
import { findStockShortages, groupStockDemand } from "@/lib/stock";
import { stockLevel } from "@/lib/stock-level";

const line = (id: number, quantity: number, stock: number, name = "Sofa") => ({
  quantity,
  productItem: { id, stock, product: { name } },
});

describe("cart stock check", () => {
  it("adds up rows of the same variant (other colour or additions)", () => {
    const demand = groupStockDemand([line(1, 2, 3), line(1, 2, 3), line(2, 1, 9)]);
    expect(demand).toEqual([
      { productItemId: 1, productName: "Sofa", stock: 3, quantity: 4 },
      { productItemId: 2, productName: "Sofa", stock: 9, quantity: 1 },
    ]);
  });

  it("reports only variants with more in the cart than in stock", () => {
    const shortages = findStockShortages(
      groupStockDemand([
        line(1, 4, 3, "Sofa Oslo"),
        line(2, 1, 0, "Fotel"),
        line(3, 1, -2, "Stół"),
        line(4, 5, 5, "Szafa"),
      ]),
    );
    expect(shortages).toEqual([
      "Sofa Oslo: dostępne tylko 3 szt.",
      "Fotel: brak w magazynie",
      "Stół: brak w magazynie",
    ]);
  });
});

describe("orderStockLines", () => {
  it("counts products per variant and skips services", () => {
    const items = [
      { kind: "product", quantity: 1, productItem: { id: 5, product: { name: "Sofa" } } },
      { kind: "product", quantity: 2, productItem: { id: 5, product: { name: "Sofa" } } },
      { kind: "service", code: "DELIVERY", quantity: 1, lineTotal: 99 },
      { kind: "product", quantity: 0, productItem: { id: 6 } },
      { kind: "product", quantity: 1, productItem: { id: "abc" } },
    ];
    expect(orderStockLines(items)).toEqual([
      { productItemId: 5, productName: "Sofa", quantity: 3 },
    ]);
  });
});

describe("stockLevel", () => {
  it.each([
    [-1, "out"],
    [0, "out"],
    [1, "low"],
    [5, "low"],
    [6, "ok"],
  ])("stock %i → %s", (stock, level) => {
    expect(stockLevel(stock)).toBe(level);
  });
});

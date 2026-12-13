import { describe, expect, it } from "vitest";
import { pageHref, pageTokens, parsePage, totalPages } from "@/lib/pagination";
import { parseRouteId } from "@/lib/parse-route-id";
import { minPrice, sortByPrice } from "@/lib/product-price";

describe("parsePage", () => {
  it("no parameter means page 1", () => {
    expect(parsePage(undefined)).toBe(1);
  });

  it("accepts plain positive numbers", () => {
    expect(parsePage("3")).toBe(3);
  });

  it.each(["0", "-1", "abc", "1.5", "02", "1234567", ""])(
    "rejects „%s” (the page answers 404)",
    (raw) => {
      expect(parsePage(raw)).toBeNull();
    },
  );

  it("rejects repeated ?page=…&page=…", () => {
    expect(parsePage(["1", "2"])).toBeNull();
  });
});

describe("totalPages", () => {
  it("is at least 1 and rounds up", () => {
    expect(totalPages(0, 12)).toBe(1);
    expect(totalPages(12, 12)).toBe(1);
    expect(totalPages(13, 12)).toBe(2);
  });
});

describe("pageTokens", () => {
  it("shows every page when there are few", () => {
    expect(pageTokens(1, 1)).toEqual([1]);
    expect(pageTokens(2, 3)).toEqual([1, 2, 3]);
  });

  it("collapses distant pages into an ellipsis", () => {
    expect(pageTokens(5, 10)).toEqual([1, "ellipsis", 4, 5, 6, "ellipsis", 10]);
    expect(pageTokens(1, 10)).toEqual([1, 2, "ellipsis", 10]);
  });

  it("shows the page number instead of an ellipsis that would hide one page", () => {
    expect(pageTokens(4, 10)).toEqual([1, 2, 3, 4, 5, "ellipsis", 10]);
  });
});

describe("pageHref", () => {
  it("keeps other parameters and drops ?page for page 1", () => {
    const params = { sort: "price_asc", page: "3", q: undefined };
    expect(pageHref("/category/1", 1, params)).toBe("/category/1?sort=price_asc");
    expect(pageHref("/category/1", 2, params)).toBe(
      "/category/1?sort=price_asc&page=2",
    );
    expect(pageHref("/category/1", 1)).toBe("/category/1");
  });
});

describe("parseRouteId", () => {
  it("accepts database ids and rejects anything else", () => {
    expect(parseRouteId("42")).toBe(42);
    expect(parseRouteId("0")).toBeNull();
    expect(parseRouteId("abc")).toBeNull();
    expect(parseRouteId("1e3")).toBeNull();
    expect(parseRouteId("2147483648")).toBeNull(); // poza zakresem Int w Postgres
  });
});

describe("product prices", () => {
  it("„od” price is the cheapest variant", () => {
    expect(minPrice([{ price: 1899 }, { price: 1499 }, { price: 2299 }])).toBe(1499);
    expect(minPrice([])).toBe(0);
  });

  it("sorts by the „od” price without changing the input", () => {
    const products = [
      { name: "B", items: [{ price: 900 }] },
      { name: "A", items: [{ price: 300 }, { price: 1200 }] },
      { name: "C", items: [{ price: 600 }] },
    ];
    expect(sortByPrice(products, "price_asc").map((p) => p.name)).toEqual(["A", "C", "B"]);
    expect(sortByPrice(products, "price_desc").map((p) => p.name)).toEqual(["B", "C", "A"]);
    expect(products.map((p) => p.name)).toEqual(["B", "A", "C"]);
  });
});

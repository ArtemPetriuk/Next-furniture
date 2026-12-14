import { describe, expect, it } from "vitest";
import { products as catalog } from "../../../prisma/constants";
import {
  buildFurnitureSet,
  lightness,
  pickColor,
  solveKnapsack,
  type FurnitureSet,
  type SetProduct,
  type SetRequestItem,
} from "@/lib/furniture-set";
import {
  FURNITURE_TYPES,
  ROOM_FURNITURE,
  ROOM_IDS,
  isFurnitureType,
} from "@/lib/furniture-types";

let nextId = 1;
const product = (
  name: string,
  categoryId: number,
  prices: number[],
  extra: Partial<SetProduct> = {},
): SetProduct => {
  const id = nextId++;
  return {
    id,
    name,
    categoryId,
    imageUrl: `/images/${id}.webp`,
    rooms: ["salon"],
    rating: { average: 4.5, count: 3 },
    items: prices.map((price, i) => ({
      id: id * 100 + i,
      price,
      options: `wariant ${i + 1}`,
      stock: 10,
    })),
    colors: [],
    colorImages: [],
    ...extra,
  };
};

const sofa = product("Kanapa Oslo", 1, [1699, 2299]);
const bigSofa = product("Kanapa skórzana", 1, [3499, 4199]);
const coffeeTable = product("Stół kawowy Szklany", 2, [599, 699]);
const armchair = product("Fotel uszak", 9, [899, 1199]);
const shop = [sofa, bigSofa, coffeeTable, armchair];

const one = (type: (typeof FURNITURE_TYPES)[number], quantity = 1) => ({
  type,
  quantity,
});
const LIVING_ROOM = [one("sofa"), one("coffee_table"), one("armchair")];

describe("isFurnitureType", () => {
  it("gives every product of the catalog exactly one type", () => {
    for (const item of catalog) {
      const types = FURNITURE_TYPES.filter((type) => isFurnitureType(item, type));
      expect(types, item.name).toHaveLength(1);
    }
  });

  it("every type exists in the catalog", () => {
    for (const type of FURNITURE_TYPES) {
      expect(catalog.some((item) => isFurnitureType(item, type)), type).toBe(true);
    }
  });
});

describe("ROOM_FURNITURE", () => {
  it("suggests only furniture the shop has for that room", () => {
    for (const room of ROOM_IDS) {
      for (const type of ROOM_FURNITURE[room]) {
        const found = catalog.some(
          (item) =>
            isFurnitureType(item, type) &&
            (item._filterTags as string[]).includes(room),
        );
        expect(found, `${room}: ${type}`).toBe(true);
      }
    }
  });
});

describe("solveKnapsack", () => {
  // Повний перебір — еталон, з яким звіряємо динамічне програмування
  const bruteForce = (
    groups: { cost: number; score: number }[][],
    budget: number,
  ) => {
    let best = 0;
    const visit = (i: number, left: number, value: number) => {
      if (i === groups.length) {
        best = Math.max(best, value);
        return;
      }
      visit(i + 1, left, value);
      const presence = 100 * 2 ** (groups.length - 1 - i);
      for (const c of groups[i]) {
        if (c.cost <= left) visit(i + 1, left - c.cost, value + presence + c.score);
      }
    };
    visit(0, budget, 0);
    return best;
  };

  it("finds the same optimum as checking every combination", () => {
    let seed = 7;
    const random = (max: number) => {
      seed = (seed * 16807) % 2147483647;
      return seed % max;
    };
    for (let round = 0; round < 60; round++) {
      const groups = Array.from({ length: 1 + random(4) }, () =>
        Array.from({ length: random(5) }, () => ({
          cost: 1 + random(60),
          score: random(100) / 25,
        })),
      );
      const budget = random(160);
      const picked = solveKnapsack(groups, budget);
      const cost = picked.reduce((sum, c) => sum + (c?.cost ?? 0), 0);
      const value = picked.reduce(
        (sum, c, i) =>
          sum + (c ? 100 * 2 ** (groups.length - 1 - i) + c.score : 0),
        0,
      );
      expect(cost).toBeLessThanOrEqual(budget);
      expect(value).toBeCloseTo(bruteForce(groups, budget), 6);
    }
  });
});

describe("buildFurnitureSet", () => {
  it("fits the whole set in the budget and adds the total up", () => {
    const set = buildFurnitureSet(shop, { budget: 6000, items: LIVING_ROOM });
    expect(set.lines.map((l) => l.type)).toEqual([
      "sofa",
      "coffee_table",
      "armchair",
    ]);
    expect(set.total).toBeLessThanOrEqual(6000);
    expect(set.total).toBe(
      set.lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0),
    );
    expect(set.missing).toEqual([]);
  });

  it("drops the least important furniture first and says what it costs", () => {
    const set = buildFurnitureSet(shop, { budget: 2400, items: LIVING_ROOM });
    expect(set.lines.map((l) => l.type)).toEqual(["sofa", "coffee_table"]);
    expect(set.missing).toEqual([
      { label: "Fotel", quantity: 1, cheapest: 899 },
    ]);
  });

  it("returns no lines when nothing fits", () => {
    const set = buildFurnitureSet(shop, { budget: 100, items: LIVING_ROOM });
    expect(set.lines).toEqual([]);
    expect(set.missing).toHaveLength(3);
  });

  it("takes the cheapest variants when asked to", () => {
    const set = buildFurnitureSet(shop, {
      budget: 10_000,
      items: LIVING_ROOM,
      cheapest: true,
    });
    expect(set.total).toBe(1699 + 599 + 899);
  });

  it("counts the quantity in the price and the stock", () => {
    const chair = product("Krzesło do jadalni", 5, [199]);
    const chairs = [one("dining_chair", 4)];
    expect(
      buildFurnitureSet([chair], { budget: 796, items: chairs }).total,
    ).toBe(796);
    expect(
      buildFurnitureSet([chair], { budget: 795, items: chairs }).lines,
    ).toEqual([]);

    const lastThree = { ...chair, items: [{ ...chair.items[0], stock: 3 }] };
    expect(
      buildFurnitureSet([lastThree], { budget: 9999, items: chairs }).missing,
    ).toEqual([{ label: "Krzesło", quantity: 4, cheapest: null }]);
  });

  describe("changing a set", () => {
    const [chairOnly, chairWithStool] = armchair.items;
    const change = (
      item: Partial<SetRequestItem>,
      budget = 9000,
      type: SetRequestItem["type"] = "armchair",
    ) =>
      buildFurnitureSet(shop, {
        budget,
        items: [
          // Дешевий диван без change має лишитися, хоч бюджет дозволяє дорожчий
          { ...one("sofa"), currentVariantId: sofa.items[0].id },
          { ...one(type), ...item },
        ],
      });
    const variants = (set: FurnitureSet) => set.lines.map((l) => l.variantId);

    it("replaces only what was asked for", () => {
      const set = change({
        currentVariantId: chairWithStool.id,
        change: "cheaper",
      });
      expect(variants(set)).toEqual([sofa.items[0].id, chairOnly.id]);
      expect(set.unchanged).toEqual([]);
    });

    it("keeps the product and says so when there is nothing else", () => {
      const cheaper = change({ currentVariantId: chairOnly.id, change: "cheaper" });
      expect(variants(cheaper)).toEqual([sofa.items[0].id, chairOnly.id]);
      expect(cheaper.unchanged).toEqual(["Fotel"]);

      const other = change({ currentVariantId: chairOnly.id, change: "different" });
      expect(other.unchanged).toEqual(["Fotel"]);
    });

    it("keeps the product when a better one does not fit the budget", () => {
      const set = change(
        { currentVariantId: chairOnly.id, change: "better" },
        1699 + 1000,
      );
      expect(variants(set)).toEqual([sofa.items[0].id, chairOnly.id]);
      expect(set.unchanged).toEqual(["Fotel"]);
    });
  });

  it("prefers furniture for the room, but uses other if there is none", () => {
    const office = product("Kanapa biurowa", 1, [3000], { rooms: ["gabinet"] });
    const request = { budget: 9000, items: [one("sofa")] };
    const pick = (room: "gabinet" | "taras") =>
      buildFurnitureSet([sofa, office], { ...request, room }).lines[0].productId;
    expect(pick("gabinet")).toBe(office.id);
    expect([sofa.id, office.id]).toContain(pick("taras"));
  });
});

describe("colors", () => {
  const colored = product("Kanapa Milano", 1, [1899], {
    imageUrl: "/images/cream.webp",
    colors: [
      { id: 1, name: "Butelkowa zieleń", hex: "#166534" },
      { id: 2, name: "Pudrowy róż", hex: "#fbcfe8" },
      { id: 3, name: "Kremowy welur", hex: "#ede6da" },
    ],
    colorImages: [
      { colorId: 1, imageUrl: "/images/green.webp" },
      { colorId: 2, imageUrl: "/images/pink.webp" },
      { colorId: 3, imageUrl: "/images/cream.webp" },
    ],
  });

  it("uses the color of the main photo unless a tone was asked for", () => {
    expect(pickColor(colored)?.name).toBe("Kremowy welur");
    expect(pickColor(colored, "light")?.name).toBe("Kremowy welur");
    expect(pickColor(colored, "dark")?.name).toBe("Butelkowa zieleń");
    expect(pickColor(sofa)).toBeNull();
  });

  it("takes the darkest color for a dark set, not just a darkish main photo", () => {
    const leather = product("Kanapa skórzana", 1, [3499], {
      imageUrl: "/images/cognac.webp",
      colors: [
        { id: 1, name: "Czarna skóra", hex: "#111827" },
        { id: 2, name: "Koniakowy", hex: "#9a3412" },
      ],
      colorImages: [
        { colorId: 1, imageUrl: "/images/black.webp" },
        { colorId: 2, imageUrl: "/images/cognac.webp" },
      ],
    });
    expect(pickColor(leather, "dark")?.name).toBe("Czarna skóra");
    expect(pickColor(leather)?.name).toBe("Koniakowy");
  });

  it("measures lightness from black to white", () => {
    expect(lightness("#000000")).toBeCloseTo(0);
    expect(lightness("#ffffff")).toBeCloseTo(100);
  });
});

import { describe, expect, it } from "vitest";
import { rankByRating } from "@/lib/top-rated";

const ids = (list: { productId: number }[]) => list.map((s) => s.productId);

describe("rankByRating", () => {
  it("puts many good reviews above a single perfect one", () => {
    const ranked = rankByRating(
      [
        { productId: 1, average: 5, count: 1 },
        { productId: 2, average: 4.8, count: 10 },
        { productId: 3, average: 3, count: 5 },
      ],
      { limit: 3 },
    );
    expect(ids(ranked)).toEqual([2, 1, 3]);
  });

  it("breaks ties by review count, then by id, and respects the limit", () => {
    const ranked = rankByRating(
      [
        { productId: 7, average: 4.5, count: 2 },
        { productId: 4, average: 4.5, count: 2 },
        { productId: 9, average: 4.5, count: 4 },
      ],
      { limit: 2 },
    );
    expect(ids(ranked)).toEqual([9, 4]);
  });

  it("skips products with too few reviews and handles no reviews", () => {
    const ranked = rankByRating(
      [
        { productId: 1, average: 5, count: 1 },
        { productId: 2, average: 4, count: 2 },
      ],
      { limit: 5, minReviews: 2 },
    );
    expect(ids(ranked)).toEqual([2]);
    expect(rankByRating([], { limit: 5 })).toEqual([]);
  });
});

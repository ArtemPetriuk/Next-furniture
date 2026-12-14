import prisma from "@prisma/prisma-client";

export type RatingStats = { productId: number; average: number; count: number };

/** Скільки «уявних» середніх оцінок додаємо кожному товару (див. нижче). */
const PRIOR_WEIGHT = 3;

/**
 * Зважена оцінка: що менше в товару відгуків, то ближче вона до середньої
 * по магазину.
 */
export const weightedRating = (
  { average, count }: { average: number; count: number },
  storeAverage: number,
) =>
  (PRIOR_WEIGHT * storeAverage + average * count) / (PRIOR_WEIGHT + count);

/**
 * Найкращі товари за відгуками. Звичайне середнє поставило б товар з однією
 * «п'ятіркою» вище за товар із десятьма оцінками по 4,9, тож рахуємо
 * зважене середнє: до оцінок товару додаємо PRIOR_WEIGHT середніх оцінок
 * по всьому магазину. Чим більше відгуків, тим менше впливає ця поправка.
 */
export function rankByRating(
  stats: RatingStats[],
  { limit, minReviews = 1 }: { limit: number; minReviews?: number },
): RatingStats[] {
  const totalCount = stats.reduce((sum, s) => sum + s.count, 0);
  if (totalCount === 0) return [];
  const storeAverage =
    stats.reduce((sum, s) => sum + s.average * s.count, 0) / totalCount;

  return stats
    .filter((s) => s.count >= minReviews)
    .map((s) => ({ s, score: weightedRating(s, storeAverage) }))
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.s.count - a.s.count ||
        a.s.productId - b.s.productId,
    )
    .slice(0, limit)
    .map(({ s }) => s);
}

export type TopRatedProduct = {
  id: number;
  name: string;
  imageUrl: string;
  description: string | null;
  items: { price: number }[];
  rating: { average: number; count: number };
};

/** Товари для секції «Najwyżej oceniane» на головній, у порядку рейтингу. */
export async function findTopRatedProducts(
  limit: number,
): Promise<TopRatedProduct[]> {
  const groups = await prisma.review.groupBy({
    by: ["productId"],
    _avg: { rating: true },
    _count: { _all: true },
  });

  const ranked = rankByRating(
    groups.map((g) => ({
      productId: g.productId,
      average: g._avg.rating ?? 0,
      count: g._count._all,
    })),
    { limit, minReviews: 2 },
  );
  if (ranked.length === 0) return [];

  const products = await prisma.product.findMany({
    where: { id: { in: ranked.map((r) => r.productId) } },
    select: {
      id: true,
      name: true,
      imageUrl: true,
      description: true,
      items: { select: { price: true } },
    },
  });
  const byId = new Map(products.map((p) => [p.id, p]));

  return ranked.flatMap((r) => {
    const product = byId.get(r.productId);
    // Товар без варіантів купити не можна — у добірку не ставимо
    if (!product || product.items.length === 0) return [];
    return [{ ...product, rating: { average: r.average, count: r.count } }];
  });
}

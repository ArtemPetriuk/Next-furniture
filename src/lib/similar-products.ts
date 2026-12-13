import prisma from "@prisma/prisma-client";

export const SIMILAR_PRODUCTS_LIMIT = 4;

export type SimilarProduct = {
  id: number;
  name: string;
  imageUrl: string;
  price: number;
};

const minPrice = (items: { price: number }[]) =>
  items.length > 0 ? Math.min(...items.map((item) => item.price)) : 0;

/**
 * Товари з тієї ж категорії, найближчі за ціною до поточного.
 * Інші категорії не підмішуємо: диван поруч із шафкою для ванної не «схожий».
 */
export async function getSimilarProducts(product: {
  id: number;
  categoryId: number;
  items: { price: number }[];
}): Promise<SimilarProduct[]> {
  const candidates = await prisma.product.findMany({
    where: { categoryId: product.categoryId, id: { not: product.id } },
    select: {
      id: true,
      name: true,
      imageUrl: true,
      items: { select: { price: true } },
    },
  });

  const basePrice = minPrice(product.items);

  return candidates
    .map(({ items, ...rest }) => ({ ...rest, price: minPrice(items) }))
    .sort(
      (a, b) =>
        Math.abs(a.price - basePrice) - Math.abs(b.price - basePrice) ||
        a.id - b.id,
    )
    .slice(0, SIMILAR_PRODUCTS_LIMIT);
}

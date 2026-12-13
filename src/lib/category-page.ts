import prisma from "@prisma/prisma-client";
import { CATEGORY_PAGE_SIZE, totalPages } from "./pagination";
import { isPriceSort, minPrice, sortByPrice } from "./product-price";

export type CategoryPageProduct = {
  id: number;
  name: string;
  imageUrl: string;
  description: string | null;
  price: number;
};

export type CategoryPageResult = {
  products: CategoryPageProduct[];
  totalItems: number;
  totalPages: number;
};

const cardSelect = {
  id: true,
  name: true,
  imageUrl: true,
  description: true,
  items: { select: { price: true } },
} as const;

/**
 * Одна сторінка товарів категорії.
 * «Najnowsze» — skip/take прямо в базі. Ціну «від» Prisma сортувати не вміє
 * (це мінімум по варіантах), тому для сортування за ціною беремо лише id і ціни
 * всіх товарів категорії, сортуємо їх і дочитуємо картки для потрібної сторінки.
 */
export async function getCategoryPage(
  categoryId: number,
  page: number,
  sortBy: string | undefined,
): Promise<CategoryPageResult> {
  const where = { categoryId };
  const skip = (page - 1) * CATEGORY_PAGE_SIZE;

  let rows: (Omit<CategoryPageProduct, "price"> & { items: { price: number }[] })[];
  let totalItems: number;

  if (isPriceSort(sortBy)) {
    const priced = await prisma.product.findMany({
      where,
      orderBy: { id: "desc" },
      select: { id: true, items: { select: { price: true } } },
    });
    totalItems = priced.length;

    const pageIds = sortByPrice(priced, sortBy)
      .slice(skip, skip + CATEGORY_PAGE_SIZE)
      .map((p) => p.id);
    const cards = await prisma.product.findMany({
      where: { id: { in: pageIds } },
      select: cardSelect,
    });
    const byId = new Map(cards.map((card) => [card.id, card]));
    rows = pageIds.flatMap((id) => byId.get(id) ?? []);
  } else {
    [totalItems, rows] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        orderBy: { id: "desc" },
        skip,
        take: CATEGORY_PAGE_SIZE,
        select: cardSelect,
      }),
    ]);
  }

  return {
    products: rows.map(({ items, ...card }) => ({
      ...card,
      price: minPrice(items),
    })),
    totalItems,
    totalPages: totalPages(totalItems, CATEGORY_PAGE_SIZE),
  };
}

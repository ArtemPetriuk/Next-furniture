import prisma from "@prisma/prisma-client";
import { CATEGORY_PAGE_SIZE, totalPages } from "./pagination";
import { isPriceSort, minPrice, sortByPrice } from "./product-price";
import { with3dFirst } from "./product-order";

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
 * Ні ціну «від» (мінімум по варіантах), ні «спершу товари з 3D» Prisma сортувати
 * не вміє, тому беремо лише id і ціни всіх товарів категорії, сортуємо їх тут
 * і дочитуємо картки для потрібної сторінки. Товарів у категорії небагато.
 */
export async function getCategoryPage(
  categoryId: number,
  page: number,
  sortBy: string | undefined,
): Promise<CategoryPageResult> {
  const where = { categoryId };
  const skip = (page - 1) * CATEGORY_PAGE_SIZE;

  const priced = await prisma.product.findMany({
    where,
    orderBy: { id: "desc" },
    select: { id: true, items: { select: { price: true } } },
  });
  const totalItems = priced.length;

  // Сортування за ціною вибрав покупець — його не чіпаємо; типово 3D-товари першими
  const ordered = isPriceSort(sortBy) ? sortByPrice(priced, sortBy) : with3dFirst(priced);
  const pageIds = ordered.slice(skip, skip + CATEGORY_PAGE_SIZE).map((p) => p.id);
  const cards = await prisma.product.findMany({
    where: { id: { in: pageIds } },
    select: cardSelect,
  });
  const byId = new Map(cards.map((card) => [card.id, card]));
  const rows = pageIds.flatMap((id) => byId.get(id) ?? []);

  return {
    products: rows.map(({ items, ...card }) => ({
      ...card,
      price: minPrice(items),
    })),
    totalItems,
    totalPages: totalPages(totalItems, CATEGORY_PAGE_SIZE),
  };
}

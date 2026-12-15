import prisma from "../../prisma/prisma-client";
import { Prisma } from "@prisma/client";
import { HOME_PRODUCTS_PER_CATEGORY } from "./pagination";
import { isPriceSort, sortByPrice } from "./product-price";
import { sortCategories } from "./category-order";
import { with3dFirst } from "./product-order";

export interface GetSearchParams {
  sortBy?: string;
  /** Типи меблів: id категорій через кому */
  categories?: string;
  /** Пошук за назвою / описом */
  q?: string;
  rooms?: string;
  office_zones?: string;
  cafe_zones?: string;
  hotel_zones?: string;
  priceFrom?: string;
  priceTo?: string;
}

export const findFurniture = async (params: GetSearchParams) => {
  // 1. Збираємо всі вибрані галочки (фільтри) в один масив
  const selectedFilters = [
    ...(params.rooms?.split(",") || []),
    ...(params.office_zones?.split(",") || []),
    ...(params.cafe_zones?.split(",") || []),
    ...(params.hotel_zones?.split(",") || []),
  ];

  // Визначаємо ціни
  // Не через `|| запасне`: priceTo=0 — це справжня межа «до 0 zł»,
  // а не відсутність фільтра (інакше 0–0 показувало всі товари)
  const price = (value: string | undefined, fallback: number) => {
    const n = Number(value);
    return value !== undefined && value.trim() !== "" && Number.isFinite(n)
      ? n
      : fallback;
  };
  const minPrice = price(params.priceFrom, 0);
  const maxPrice = price(params.priceTo, 100000);

  const categoryIds = (params.categories?.split(",") || [])
    .map(Number)
    .filter(Number.isInteger);

  // Кожне слово запиту має знайтися в назві, описі або назві категорії
  const words = (typeof params.q === "string" ? params.q : "")
    .trim()
    .split(/\s+/)
    .filter((word) => word.length > 0)
    .slice(0, 6);
  const textFilter: Prisma.ProductWhereInput[] = words.map((word) => ({
    OR: [
      { name: { contains: word, mode: "insensitive" } },
      { description: { contains: word, mode: "insensitive" } },
      { category: { name: { contains: word, mode: "insensitive" } } },
    ],
  }));

  // 2. Робимо запит до бази даних (ТВІЙ КОД ФІЛЬТРАЦІЇ)
  const categories = await prisma.category.findMany({
    where: categoryIds.length > 0 ? { id: { in: categoryIds } } : undefined,
    include: {
      products: {
        orderBy: {
          id: "desc", // Сортування за замовчуванням (нові зверху)
        },
        where: {
          AND: textFilter,
          // Фільтр по ціні
          items: {
            some: {
              price: {
                gte: minPrice,
                lte: maxPrice,
              },
            },
          },
          // Фільтрація по тегах/зонах (твоя логіка)
          ...(selectedFilters.length > 0
            ? {
                filterOptions: {
                  some: {
                    value: {
                      in: selectedFilters,
                    },
                  },
                },
              }
            : {}),
        },
        include: {
          items: true,
          additionally: true,
        },
      },
    },
  });

  // 3. Сортування за ціною «від» (найдешевший варіант) або типове (3D-товари першими), потім вітрина:
  // головна показує лише перші товари категорії, решта — на /category/[id]
  const sortBy = params.sortBy;

  return sortCategories(categories)
    .filter((category) => category.products.length > 0)
    .map((category) => {
      const products = isPriceSort(sortBy)
        ? sortByPrice(category.products, sortBy)
        : with3dFirst(category.products);

      return {
        ...category,
        totalProducts: products.length,
        products: products.slice(0, HOME_PRODUCTS_PER_CATEGORY),
      };
    });
};

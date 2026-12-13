import prisma from "../../prisma/prisma-client";
import { HOME_PRODUCTS_PER_CATEGORY } from "./pagination";
import { isPriceSort, sortByPrice } from "./product-price";

export interface GetSearchParams {
  sortBy?: string;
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
  const minPrice = Number(params.priceFrom) || 0;
  const maxPrice = Number(params.priceTo) || 100000;

  // 2. Робимо запит до бази даних (ТВІЙ КОД ФІЛЬТРАЦІЇ)
  const categories = await prisma.category.findMany({
    include: {
      products: {
        orderBy: {
          id: "desc", // Сортування за замовчуванням (нові зверху)
        },
        where: {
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

  // 3. Сортування за ціною «від» (найдешевший варіант), потім вітрина:
  // головна показує лише перші товари категорії, решта — на /category/[id]
  const sortBy = params.sortBy;

  return categories
    .filter((category) => category.products.length > 0)
    .map((category) => {
      const products = isPriceSort(sortBy)
        ? sortByPrice(category.products, sortBy)
        : category.products;

      return {
        ...category,
        totalProducts: products.length,
        products: products.slice(0, HOME_PRODUCTS_PER_CATEGORY),
      };
    });
};

import type { Prisma } from "@prisma/client";
import type { ProductFormData } from "./product-schema";

type ExistingProduct = {
  id: number;
  items: { id: number }[];
  colors: { id: number; name: string; hex: string }[];
};

/** Чи всі id з форми належать цьому товару (нові записи id не мають). */
export const ownsEveryId = (
  existing: { id: number }[],
  submitted: { id?: number }[],
) => {
  const ids = new Set(existing.map(({ id }) => id));
  return submitted.every(({ id }) => id === undefined || ids.has(id));
};

const removedIds = (
  existing: { id: number }[],
  submitted: { id?: number }[],
) => {
  const kept = new Set(submitted.map(({ id }) => id));
  return existing.map(({ id }) => id).filter((id) => !kept.has(id));
};

/** Запити, які зберігають відредагований товар. Виконувати однією транзакцією. */
export function productUpdateSteps(
  db: Prisma.TransactionClient,
  product: ExistingProduct,
  data: ProductFormData,
) {
  const removedItems = removedIds(product.items, data.variants);
  const removedColors = removedIds(product.colors, data.colors);
  const changedColors = data.colors.filter((color) => {
    const before = product.colors.find(({ id }) => id === color.id);
    return before && (before.name !== color.name || before.hex !== color.hex);
  });

  return [
    // Видалений варіант чи колір більше не можна купити, тож прибираємо його
    // й з кошиків; сума кошика перерахується при наступному завантаженні
    db.cartItem.deleteMany({
      where: {
        OR: [
          { productItemId: { in: removedItems } },
          {
            productItem: { productId: product.id },
            colors: { some: { id: { in: removedColors } } },
          },
        ],
      },
    }),
    db.productItem.deleteMany({ where: { id: { in: removedItems } } }),
    ...data.variants
      .filter((v) => v.id !== undefined)
      .map((v) =>
        db.productItem.update({
          where: { id: v.id },
          data: {
            options: v.options,
            price: v.price,
            ...(v.stock !== undefined && { stock: v.stock }),
          },
        }),
      ),
    ...changedColors.map(({ id, name, hex }) =>
      db.color.update({ where: { id }, data: { name, hex } }),
    ),
    db.productColorImage.deleteMany({
      where: { productId: product.id, colorId: { in: removedColors } },
    }),
    db.product.update({
      where: { id: product.id },
      data: {
        name: data.name,
        description: data.description,
        imageUrl: data.imageUrl,
        categoryId: data.categoryId,
        additionally: {
          set: data.additionallyIds.map((id) => ({ id })),
        },
        filterOptions: {
          set: data.filterOptionIds.map((id) => ({ id })),
        },
        colors: {
          disconnect: removedColors.map((id) => ({ id })),
          create: data.colors
            .filter((color) => color.id === undefined)
            .map(({ name, hex }) => ({ name, hex })),
        },
        items: {
          createMany: {
            data: data.variants
              .filter((v) => v.id === undefined)
              .map((v) => ({
                options: v.options,
                price: v.price,
                stock: v.stock!,
              })),
          },
        },
      },
    }),
    // Сам колір видаляємо, лише якщо ним не користується інший товар
    db.color.deleteMany({
      where: { id: { in: removedColors }, products: { none: {} } },
    }),
  ];
}

/**
 * Перевірка залишків на складі для кошика й замовлення.
 *
 * Один варіант товару (ProductItem) може лежати в кошику кількома рядками
 * (інший колір або інші додатки), а склад у них спільний. Тому кількість
 * завжди рахуємо сумарно по productItemId.
 */

export const stockLimitMessage = (productName: string, available: number) =>
  available > 0
    ? `${productName}: dostępne tylko ${available} szt.`
    : `${productName}: brak w magazynie`;

/** Залишок змінився між перевіркою і списанням (хтось купив раніше). */
export class OutOfStockError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OutOfStockError";
  }
}

type StockCartLine = {
  quantity: number;
  productItem: { id: number; stock: number; product: { name: string } };
};

export type StockDemand = {
  productItemId: number;
  productName: string;
  stock: number;
  quantity: number;
};

/** Сумарна потреба по кожному варіанту товару в кошику. */
export const groupStockDemand = (lines: StockCartLine[]): StockDemand[] => {
  const byItem = new Map<number, StockDemand>();

  for (const line of lines) {
    const { id, stock, product } = line.productItem;
    const entry = byItem.get(id);
    if (entry) {
      entry.quantity += line.quantity;
    } else {
      byItem.set(id, {
        productItemId: id,
        productName: product.name,
        stock,
        quantity: line.quantity,
      });
    }
  }

  return Array.from(byItem.values());
};

/** Повідомлення про кожен варіант, якого в кошику більше, ніж на складі. */
export const findStockShortages = (demand: StockDemand[]) =>
  demand
    .filter((d) => d.quantity > d.stock)
    .map((d) => stockLimitMessage(d.productName, Math.max(0, d.stock)));

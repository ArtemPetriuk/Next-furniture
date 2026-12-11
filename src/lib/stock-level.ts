/** Залишок, з якого варіант уже вважається таким, що закінчується (без Prisma — можна в клієнті). */
export const LOW_STOCK_THRESHOLD = 5;

export type StockLevel = "out" | "low" | "ok";

export const stockLevel = (stock: number): StockLevel =>
  stock <= 0 ? "out" : stock <= LOW_STOCK_THRESHOLD ? "low" : "ok";

type Priced = { items: { price: number }[] };

/** Ціна «від»: найдешевший варіант товару (0, якщо варіантів немає) */
export const minPrice = (items: { price: number }[]) =>
  items.length > 0 ? Math.min(...items.map((item) => item.price)) : 0;

export type PriceSort = "price_asc" | "price_desc";

export const isPriceSort = (value: unknown): value is PriceSort =>
  value === "price_asc" || value === "price_desc";

/** Стабільне сортування за ціною «від»; повертає новий масив */
export function sortByPrice<T extends Priced>(products: T[], sort: PriceSort) {
  const direction = sort === "price_asc" ? 1 : -1;
  return [...products].sort(
    (a, b) => direction * (minPrice(a.items) - minPrice(b.items)),
  );
}

/** Товарів на одній сторінці категорії (ділиться на 2, 3 і 4 колонки сітки) */
export const CATEGORY_PAGE_SIZE = 12;

/** Скільки товарів категорії показує головна; решта — «Zobacz wszystkie» */
export const HOME_PRODUCTS_PER_CATEGORY = 5;

/**
 * ?page=… → номер сторінки. Без параметра — 1.
 * null для сміття на кшталт "abc", "0", "1.5" або "02": такий URL — 404.
 */
export function parsePage(raw: string | string[] | undefined): number | null {
  if (raw === undefined) return 1;
  if (typeof raw !== "string" || !/^[1-9]\d{0,5}$/.test(raw)) return null;
  return Number(raw);
}

export const totalPages = (totalItems: number, pageSize: number) =>
  Math.max(1, Math.ceil(totalItems / pageSize));

export type PageToken = number | "ellipsis";

/**
 * Номери для навігації: перша, остання, поточна ±1, між ними «…».
 * 1 … 4 5 6 … 10 — як у більшості магазинів.
 */
export function pageTokens(current: number, total: number): PageToken[] {
  const pages = new Set([1, total, current - 1, current, current + 1]);
  const sorted = Array.from(pages)
    .filter((p) => p >= 1 && p <= total)
    .sort((a, b) => a - b);

  const tokens: PageToken[] = [];
  sorted.forEach((page, i) => {
    const prev = sorted[i - 1];
    if (prev !== undefined && page - prev === 2) tokens.push(prev + 1);
    else if (prev !== undefined && page - prev > 2) tokens.push("ellipsis");
    tokens.push(page);
  });
  return tokens;
}

/** URL сторінки зі збереженням інших параметрів; сторінка 1 — без ?page */
export function pageHref(
  pathname: string,
  page: number,
  params: Record<string, string | undefined> = {},
) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value && key !== "page") query.set(key, value);
  });
  if (page > 1) query.set("page", String(page));
  const qs = query.toString();
  return qs ? `${pathname}?${qs}` : pathname;
}

/**
 * id з URL (/product/[id], /category/[id]) → додатне ціле або null.
 * Без цього "/product/abc" давав NaN, Prisma падала і показувалась
 * сторінка помилки замість 404.
 */
export const parseRouteId = (value: string): number | null => {
  if (!/^\d+$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 && id <= 2147483647 ? id : null;
};

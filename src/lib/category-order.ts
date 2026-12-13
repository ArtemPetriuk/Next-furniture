/**
 * Порядок показу категорій (id): у кнопках фільтрів, секціях каталогу й
 * футері. Fotele (9) додали пізніше, але показуємо їх поруч із Krzesła (5).
 * Категорії, яких тут немає, йдуть у кінці за id.
 */
const CATEGORY_ORDER = [1, 2, 3, 4, 5, 9, 6, 7, 8];

const position = (id: number) => {
  const index = CATEGORY_ORDER.indexOf(id);
  return index === -1 ? CATEGORY_ORDER.length + id : index;
};

export const sortCategories = <T extends { id: number }>(categories: T[]) =>
  [...categories].sort((a, b) => position(a.id) - position(b.id));

import React from "react";
import {
  Additionally,
  Color,
  ProductColorImage,
  ProductItem,
} from "@prisma/client";

interface Params {
  items: ProductItem[];
  colors?: Color[];
  additionally?: Additionally[];
  /** Основне фото товару. */
  imageUrl: string;
  /** Додаткові ракурси (Product.images). */
  images?: string[];
  /** Фото товару в конкретних кольорах. */
  colorImages?: ProductColorImage[];
}

interface ReturnProps {
  /** Вибраний варіант (за замовчуванням — перший у наявності). */
  currentItem?: ProductItem;
  selectItem: (itemId: number) => void;
  selectedColor?: Color;
  selectColor: (colorId: number) => void;
  selectedAdditionally: Set<number>;
  toggleAdditionally: (id: number) => void;
  /** Ціна вибраного варіанта + вибраних додатків. */
  totalPrice: number;
  /** Вибраний варіант недоступний. */
  isOutOfStock: boolean;
  /** Жоден варіант товару недоступний. */
  isSoldOut: boolean;
  /** Фото для галереї: перше — фото вибраного кольору (або основне), далі ракурси. */
  gallery: string[];
  /** Фото, яке зараз показується великим. */
  activeImage: string;
  selectImage: (imageUrl: string) => void;
  /** Кольори для відображення: колір основного фото — першим. */
  orderedColors: Color[];
  /** Колір, який зараз на фото, якщо це не вибраний колір (немає фото чи ракурсу в ньому). */
  photoColor?: Color;
}

export const isItemInStock = (item: ProductItem) => item.stock > 0;

/** `ProductItem.options` зберігає звичайний рядок, напр. "2-osobowa". */
export const getVariantLabel = (item: Pick<ProductItem, "options">) =>
  item.options?.trim() || "Standard";

const getDefaultItem = (items: ProductItem[]) =>
  items.find(isItemInStock) ?? items[0];

export const useFurnitureOptions = ({
  items,
  colors = [],
  additionally = [],
  imageUrl,
  images = [],
  colorImages = [],
}: Params): ReturnProps => {
  const [selectedItemId, setSelectedItemId] = React.useState<number>();
  const [selectedColorId, setSelectedColorId] = React.useState<number>();
  const [selectedAdditionally, setSelectedAdditionally] = React.useState(
    () => new Set<number>(),
  );
  const [selectedImage, setSelectedImage] = React.useState<string>();

  // Інший товар → скидаємо вибір користувача (патерн «adjust state on prop change»,
  // без зайвого рендера через useEffect).
  const productKey = items.map((item) => item.id).join(",");
  const [prevProductKey, setPrevProductKey] = React.useState(productKey);
  if (prevProductKey !== productKey) {
    setPrevProductKey(productKey);
    setSelectedItemId(undefined);
    setSelectedColorId(undefined);
    setSelectedAdditionally(new Set());
    setSelectedImage(undefined);
  }

  // Явний вибір користувача, інакше — перший доступний варіант.
  const currentItem =
    items.find((item) => item.id === selectedItemId) ?? getDefaultItem(items);

  // Колір, у якому зроблене основне фото (запис ProductColorImage з imageUrl товару).
  // Він стоїть першим і вибраний за замовчуванням, щоб фото збігалося з кольором.
  const mainColorId = colorImages.find(
    (ci) => ci.imageUrl === imageUrl,
  )?.colorId;
  const orderedColors = React.useMemo(
    () =>
      mainColorId === undefined
        ? colors
        : [...colors].sort(
            (a, b) =>
              Number(b.id === mainColorId) - Number(a.id === mainColorId),
          ),
    [colors, mainColorId],
  );
  const mainColor = colors.find((color) => color.id === mainColorId);

  const selectedColor =
    colors.find((color) => color.id === selectedColorId) ?? orderedColors[0];

  const selectItem = React.useCallback(
    (itemId: number) => {
      const item = items.find((i) => i.id === itemId);
      if (item && isItemInStock(item)) setSelectedItemId(itemId);
    },
    [items],
  );

  // Новий колір → одразу показуємо його фото (скидаємо вибраний ракурс).
  const selectColor = React.useCallback((colorId: number) => {
    setSelectedColorId(colorId);
    setSelectedImage(undefined);
  }, []);

  // Фото вибраного кольору; якщо його немає — основне фото товару.
  const colorImage = selectedColor
    ? colorImages.find((ci) => ci.colorId === selectedColor.id)
    : undefined;
  const colorImageUrl = colorImage?.imageUrl;
  // Ракурси саме в цьому кольорі, якщо вони є; інакше — ракурси основного кольору.
  const colorAngles = colorImage?.images ?? [];
  const colorPhotos = colorImageUrl ? [colorImageUrl, ...colorAngles] : [];
  const gallery = Array.from(
    new Set(
      [
        colorImageUrl ?? imageUrl,
        ...(colorAngles.length > 0 ? colorAngles : images),
      ].filter(Boolean),
    ),
  );
  const activeImage =
    selectedImage && gallery.includes(selectedImage)
      ? selectedImage
      : gallery[0];

  // На фото не вибраний колір, а mainColor: для вибраного кольору ще немає фото,
  // або відкрито ракурс, знятий лише в основному кольорі.
  const photoColor =
    selectedColor &&
    !colorPhotos.includes(activeImage) &&
    mainColor &&
    mainColor.id !== selectedColor.id
      ? mainColor
      : undefined;

  const toggleAdditionally = React.useCallback((id: number) => {
    setSelectedAdditionally((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const additionsPrice = additionally.reduce(
    (sum, addition) =>
      selectedAdditionally.has(addition.id) ? sum + addition.price : sum,
    0,
  );

  return {
    currentItem,
    selectItem,
    selectedColor,
    selectColor,
    selectedAdditionally,
    toggleAdditionally,
    totalPrice: (currentItem?.price ?? 0) + additionsPrice,
    isOutOfStock: !currentItem || !isItemInStock(currentItem),
    isSoldOut: !items.some(isItemInStock),
    gallery,
    activeImage,
    selectImage: setSelectedImage,
    orderedColors,
    photoColor,
  };
};

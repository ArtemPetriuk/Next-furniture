import {
  Cart,
  CartItem,
  Additionally,
  Product,
  ProductItem,
} from "@prisma/client";

export type CartStateItem = {
  id: number;
  quantity: number;
  name: string;
  imageUrl: string;
  price: number;
  disabled?: boolean;

  // Скільки штук цього рядка можна мати з урахуванням складу
  // (інші рядки з тим самим варіантом уже займають частину залишку)
  maxQuantity: number;

  // Повертаємо масив додатків
  additionally: Array<{
    name: string;
    price: number;
  }>;

  // Вибраний колір (null, якщо товар без кольорів)
  color: {
    id: number;
    name: string;
    hex: string;
  } | null;

  // 👇 ГОЛОВНЕ ВИПРАВЛЕННЯ ТУТ
  productItem: {
    id: number;
    price: number;
    // Додаємо options сюди, щоб TypeScript не сварився
    options?: string | null;
    product: {
      id: number;
      name: string;
      imageUrl: string;
      slug: string;
    };
  };
};

interface ReturnProps {
  items: CartStateItem[];
  totalAmount: number;
}

export const getCartDetails = (data: any): ReturnProps => {
  // Сумарна кількість по кожному варіанту — склад у рядків спільний
  const inCartByProductItem = new Map<number, number>();
  for (const item of data.items) {
    const id = item.productItem.id;
    inCartByProductItem.set(
      id,
      (inCartByProductItem.get(id) ?? 0) + item.quantity,
    );
  }

  const items = data.items.map((item: any) => ({
    id: item.id,
    quantity: item.quantity,
    maxQuantity:
      typeof item.productItem.stock === "number"
        ? Math.max(
            0,
            item.productItem.stock -
              ((inCartByProductItem.get(item.productItem.id) ?? 0) -
                item.quantity),
          )
        : Number.POSITIVE_INFINITY,
    price: item.productItem.price,
    imageUrl: item.productItem.product.imageUrl,
    name: item.productItem.product.name,
    disabled: false,

    // Мапимо додатки
    additionally: item.additionally.map((ingredient: any) => ({
      name: ingredient.name,
      price: ingredient.price,
    })),

    color: item.colors?.[0]
      ? {
          id: item.colors[0].id,
          name: item.colors[0].name,
          hex: item.colors[0].hex,
        }
      : null,

    // 👇 ВАЖЛИВО: Передаємо структуру так, як її чекають компоненти
    productItem: {
      id: item.productItem.id,
      price: item.productItem.price,
      product: {
        id: item.productItem.product.id,
        name: item.productItem.product.name,
        imageUrl: item.productItem.product.imageUrl,
        slug: item.productItem.product.slug,
      },
      // Ось тут ми передаємо варіант (колір/розмір) з бази в компонент
      options: item.productItem.options,
    },
  })) as CartStateItem[];

  return {
    items,
    totalAmount: data.totalAmount,
  };
};

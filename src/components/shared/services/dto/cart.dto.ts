import {
  Cart,
  CartItem,
  Additionally,
  Color,
  Product,
  ProductItem,
} from "@prisma/client";

export type CartItemDTO = CartItem & {
  productItem: ProductItem & {
    product: Product;
  };
  additionally: Additionally[];
  colors?: Color[];
};

export interface CartDTO extends Cart {
  items: CartItemDTO[];
}

export interface CreateCartItemValues {
  productItemId: number;
  additionally?: number[];
  colorId?: number; // вибраний колір (Color.id), має належати товару
  options?: Record<string, any>;
  quantity?: number; // <- тепер поле quantity дозволене
}

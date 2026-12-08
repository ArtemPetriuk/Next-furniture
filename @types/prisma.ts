import {
  Additionally,
  Product,
  ProductItem,
  Color,
  ProductColorImage,
} from "@prisma/client";

export type ProductWithRelations = Product & {
  items: ProductItem[];
  additionally: Additionally[];
  colors: Color[];
  colorImages?: ProductColorImage[];
};

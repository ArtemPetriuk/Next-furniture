// Мінімальні дані кошика для buildOrderSnapshot

export const cartLine = ({
  id = 1,
  name = "Sofa testowa",
  price,
  quantity = 1,
  additions = [] as { id: number; name: string; price: number }[],
  color = null as { id: number; name: string; hex: string } | null,
  colorImages = [] as { colorId: number; imageUrl: string }[],
}: {
  id?: number;
  name?: string;
  price: number;
  quantity?: number;
  additions?: { id: number; name: string; price: number }[];
  color?: { id: number; name: string; hex: string } | null;
  colorImages?: { colorId: number; imageUrl: string }[];
}) => ({
  quantity,
  productItem: {
    id,
    productId: id * 10,
    price,
    options: "Standard",
    product: {
      id: id * 10,
      name,
      imageUrl: `/images/product-${id}.webp`,
      colorImages,
    },
  },
  additionally: additions,
  colors: color ? [color] : [],
});

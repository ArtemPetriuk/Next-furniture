import React from "react";
import { cn } from "@/lib/utils";
import { Title } from "./title";
import { ProductCard } from "./product-card";
import { minPrice } from "@/lib/product-price";
import type { TopRatedProduct } from "@/lib/top-rated";

/** На телефоні показуємо лише 4 (два ряди), щоб секція не розтягувалась */
const MOBILE_LIMIT = 4;

interface Props {
  products: TopRatedProduct[];
  favoriteIds?: number[];
  className?: string;
}

export const TopRatedProducts: React.FC<Props> = ({
  products,
  favoriteIds = [],
  className,
}) => {
  if (products.length === 0) return null;

  return (
    <section className={className}>
      <Title
        text="Najwyżej oceniane"
        size="md"
        as="h2"
        className="font-extrabold"
      />
      <p className="mb-5 mt-1 text-gray-600">
        Meble, które klienci oceniają najlepiej
      </p>

      <div className="grid grid-cols-2 gap-3 sm:gap-6 md:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3 xl:gap-[50px]">
        {products.map((product, index) => (
          <ProductCard
            key={product.id}
            id={product.id}
            name={product.name}
            imageUrl={product.imageUrl}
            price={minPrice(product.items)}
            description={product.description ?? undefined}
            isFavorite={favoriteIds.includes(product.id)}
            rating={product.rating}
            className={cn(index >= MOBILE_LIMIT && "max-md:hidden")}
          />
        ))}
      </div>
    </section>
  );
};

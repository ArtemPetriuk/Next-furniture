import React from "react";
import Link from "next/link";
import { Title } from "./title";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { FavoriteButton } from "./favorite-button";

interface Props {
  id: number;
  name: string;
  price: number;
  imageUrl: string;
  description?: string;
  className?: string;
  // 👇 2. Dodajemy nowy prop, żebyśmy wiedzieli, czy serduszko ma być czerwone od razu
  isFavorite?: boolean;
}

export const ProductCard: React.FC<Props> = ({
  id,
  name,
  price,
  imageUrl,
  description,
  className,
  isFavorite = false, // Domyślnie szare
}) => {
  return (
    // 1. ZEWNĘTRZNY KONTENER
    <div className={cn("group h-full w-full", className)}>
      {/* 2. WEWNĘTRZNA KARTA */}
      <div
        className={cn(
          // 👇 Dodano 'relative', aby pozycjonowanie serduszka działało poprawnie
          "relative h-full w-full rounded-2xl border border-gray-100 bg-white p-2.5 shadow-sm sm:rounded-3xl sm:p-4",
          "transition-all duration-300 ease-in-out",
          "transform-gpu will-change-transform",
          "group-hover:-translate-y-2 group-hover:border-violet-200 group-hover:shadow-xl",
        )}
      >
        {/* 👇 3. NASZE SERDUSZKO! (Unosi się nad całą kartą) */}
        <FavoriteButton
          productId={id}
          initialIsFavorite={isFavorite}
          className="absolute right-4 top-4 z-20 sm:right-7 sm:top-7" // Z-20 gwarantuje, że jest nad zdjęciem i linkiem
        />

        {/* Уся картка веде на сторінку товару: посилання «розтягнуте»
            на картку через ::after, а «Dodaj» і серце лежать поверх нього */}
        <Link
          href={`/product/${id}`}
          className="block rounded-xl after:absolute after:inset-0 after:rounded-2xl after:content-[''] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-primary sm:after:rounded-3xl"
        >
          {/* Blok zdjęcia */}
          <div className="relative flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-[#F5F5F7] sm:aspect-auto sm:h-[260px] sm:rounded-2xl">
            <img
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              src={imageUrl}
              alt={name}
            />
          </div>

          <div className="pt-3 sm:pt-4">
            <Title
              text={name}
              size="xs"
              className="mb-1 line-clamp-2 font-bold leading-tight text-gray-900 sm:text-[22px] sm:leading-normal"
            />

            <p className="hidden h-[40px] text-sm leading-tight text-gray-400 sm:line-clamp-2">
              {description || "Komfort i styl na co dzień."}
            </p>
          </div>
        </Link>

        <div className="mt-2 flex items-center justify-between gap-2 sm:mt-5">
          <span className="whitespace-nowrap text-lg font-bold text-gray-900 sm:text-[22px]">
            {price}{" "}
            <span className="text-sm font-normal text-gray-500">zł</span>
          </span>
          {/* Швидке додавання: вибір варіанта у вікні поверх списку */}
          <Link
            href={`/product/${id}/wybierz`}
            scroll={false}
            aria-label={`Dodaj do koszyka: ${name}`}
            className={cn(
              "relative z-10 inline-flex h-9 w-9 shrink-0 items-center justify-center whitespace-nowrap rounded-xl p-0 text-sm font-bold transition-colors duration-300 active:translate-y-[1px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:h-10 sm:w-auto sm:px-4",
              "bg-violet-50 text-violet-600",
              "hover:bg-violet-600 hover:text-white group-hover:bg-violet-600 group-hover:text-white",
            )}
          >
            <Plus size={20} className="sm:mr-1" />
            <span className="hidden sm:inline">Dodaj</span>
          </Link>
        </div>
      </div>
    </div>
  );
};

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { OpenAssistantButton } from "./open-assistant-button";

export type HeroProduct = { id: number; name: string; priceFrom: number };

interface Props {
  /** Товар, який стоїть на фото; без нього мітка на фото не показується */
  product: HeroProduct | null;
  className?: string;
}

// Де на фото milano-detal.webp сидіння дивана (у % від ширини й висоти)
const HOTSPOT = { left: "52%", top: "57%" };

export const HomeHero: React.FC<Props> = ({ product, className }) => {
  return (
    <section
      aria-labelledby="hero-title"
      className={cn(
        "flex flex-col gap-6 lg:relative lg:overflow-hidden lg:rounded-3xl",
        className,
      )}
    >
      {/* Текст: на телефоні над фото, від lg — поверх світлої стіни на фото */}
      <div className="relative z-10 max-w-[560px] lg:absolute lg:left-12 lg:top-12 xl:left-16 xl:top-14">
        <h1
          id="hero-title"
          className="text-[40px] font-black leading-[1.05] tracking-tight text-gray-900 [text-wrap:balance] sm:text-5xl xl:text-6xl"
        >
          Meble do Twojego domu
        </h1>
        <p className="mt-4 max-w-[440px] text-lg leading-relaxed text-gray-600">
          Sofy, łóżka, stoły i szafy w kilku rozmiarach i kolorach. Dowieziemy
          je i złożymy u Ciebie.
        </p>
        <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <a
            href="#katalog"
            className="inline-flex h-12 items-center justify-center rounded-2xl bg-primary px-6 font-bold text-white transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            Przeglądaj meble
          </a>
          <OpenAssistantButton className="justify-center" />
        </div>
      </div>

      {/* Фото. Внутрішній блок має пропорції фото, тож мітка в % завжди
          лежить на дивані, навіть коли від lg фото обрізане по висоті */}
      <div className="relative aspect-[1600/1065] overflow-hidden rounded-3xl lg:aspect-auto lg:h-[480px] lg:rounded-none xl:h-[540px]">
        <div className="absolute inset-x-0 top-0 aspect-[1600/1065] lg:top-[35%] lg:-translate-y-[35%]">
          <Image
            src="/images/milano-detal.webp"
            alt="Jasna kanapa narożna w salonie z drewnianym stolikiem kawowym"
            fill
            priority
            sizes="(min-width: 1328px) 1280px, 100vw"
            className="object-cover"
          />

          {product && (
            <Link
              href={`/product/${product.id}`}
              className="group absolute flex -translate-y-1/2 items-center gap-1.5 focus-visible:outline-none sm:gap-3"
              style={HOTSPOT}
            >
              <span className="relative flex h-5 w-5 -translate-x-1/2 items-center justify-center">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white/70 motion-reduce:hidden" />
                <span className="relative h-3.5 w-3.5 rounded-full border-[3px] border-white bg-primary shadow" />
              </span>
              <span className="rounded-xl bg-white/95 px-3 py-2 shadow-lg ring-primary transition-shadow group-hover:shadow-xl group-focus-visible:ring-2 sm:rounded-2xl sm:px-4 sm:py-2.5">
                <span className="block text-xs font-bold text-gray-900 sm:text-sm">
                  {product.name}
                </span>
                <span className="block text-xs text-gray-500 sm:text-sm">
                  od{" "}
                  <b className="text-primary">
                    {product.priceFrom.toLocaleString("pl-PL")} zł
                  </b>
                </span>
              </span>
            </Link>
          )}
        </div>

        {/* Висвітлення зліва, щоб текст читався на будь-якій ширині екрана */}
        <div className="pointer-events-none absolute inset-y-0 left-0 hidden w-2/3 bg-gradient-to-r from-[#f3efe9] via-[#f3efe9]/70 to-transparent lg:block xl:w-3/5" />
      </div>
    </section>
  );
};

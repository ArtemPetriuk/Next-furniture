"use client";

import { cn } from "@/lib/utils";
import React, { useCallback, useEffect, useState } from "react";
import { Categories } from "./categories";
import { SortPopup } from "./sort-popup";
import { CartButton } from "./cart-button";
import { ProfileButton } from "./profile-button";
import { AuthModal } from "./modals/auth-modal";
import Link from "next/link";
import Image from "next/image";
import { SearchInput } from "./search-input";
import { useSession } from "next-auth/react";
import { Heart, Search, X } from "lucide-react";

interface Props {
  /** Усі типи меблів — вкладки завжди на місці, навіть коли фільтр їх ховає */
  categories: { id: number; name: string }[];
  /** Категорії, які є в поточних результатах */
  availableIds?: number[];
  className?: string;
}

export const TopBar: React.FC<Props> = ({
  categories,
  availableIds,
  className,
}) => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [openAuthModal, setOpenAuthModal] = useState(false);
  // У закріпленій панелі пошук — іконка, що розгортається на місці категорій
  const [searchOpen, setSearchOpen] = useState(false);
  const closeSearch = useCallback(() => setSearchOpen(false), []);
  const { data: session } = useSession();

  // Компактний вигляд — лише коли панель доїхала до верху і прилипла.
  // Маркер стоїть одразу над нею: щойно він пішов за верхній край екрана,
  // панель уже закріплена. Від висоти самої панелі він не залежить.
  const stickSentinel = React.useRef<HTMLDivElement>(null);
  useEffect(() => {
    const sentinel = stickSentinel.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(([entry]) => {
      setIsScrolled(!entry.isIntersecting && entry.boundingClientRect.top < 0);
    });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <div ref={stickSentinel} aria-hidden="true" />
      <div
        className={cn(
          // Висота в обох станах однакова: якби компактна панель була нижчою,
          // сторінка під нею підскакувала б, браузер підкручував би прокрутку
          // назад, маркер знову з'являвся б — і панель мигала б без кінця.
          "relative z-10 bg-white py-3 shadow-lg shadow-black/5 transition-all lg:sticky lg:top-0 lg:py-6",
          className,
        )}
      >
        <div
          className={cn(
            "mx-auto flex items-center justify-between transition-all duration-300",
            isScrolled ? "w-full px-6" : "max-w-[1280px] px-4",
          )}
        >
          {/* ЛІВА ЧАСТИНА: Логотип + Категорії */}
          <div className="flex min-w-0 flex-1 items-center">
            <div
              className={cn(
                "hidden items-center transition-all duration-300 lg:flex",
                isScrolled
                  ? "mr-5 w-auto flex-shrink-0 opacity-100"
                  : "w-0 overflow-hidden opacity-0",
              )}
            >
              <Link
                href="/"
                aria-label="Next Furniture – strona główna"
                className="flex items-center gap-4"
              >
                <Image
                  src="/images/logo1.png"
                  alt=""
                  width={50}
                  height={50}
                  className="object-contain"
                />
                <div className="hidden flex-col min-[1720px]:flex">
                  <p className="whitespace-nowrap text-lg font-black uppercase leading-none text-black">
                    Next Furniture
                  </p>
                  <p className="mt-1 whitespace-nowrap text-[11px] font-medium leading-none text-gray-400">
                    wygodniej się nie da
                  </p>
                </div>
              </Link>
            </div>

            {/* Категорії гортаються вбік, якщо не влазять */}
            <Categories
              items={categories}
              availableIds={availableIds}
              className="flex-1"
            />
          </div>

          {/* ПРАВА ЧАСТИНА */}
          <div className="ml-auto flex flex-shrink-0 items-center gap-2 bg-white pl-3 lg:gap-4 lg:pl-5">
            {/* Пошук (лише в закріпленій панелі; згори сторінки є свій у хедері) */}
            {isScrolled && (
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="Szukaj produktów"
                className="hidden h-11 w-11 items-center justify-center rounded-2xl bg-gray-50 text-gray-600 transition-colors hover:bg-violet-50 hover:text-primary lg:flex"
              >
                <Search size={20} />
              </button>
            )}

            {/* Сортування */}
            <div className="origin-right scale-95 transition-transform hover:scale-100">
              <SortPopup compact={isScrolled} />
            </div>

            {/* Кнопки */}
            <div
              className={cn(
                "hidden items-center gap-3 overflow-hidden transition-all duration-300 lg:flex",
                isScrolled
                  ? "ml-4 w-auto translate-x-0 border-l pl-4 opacity-100"
                  : "pointer-events-none w-0 translate-x-5 opacity-0",
              )}
            >
              {/* Ulubione */}
              <Link
                href="/favorites"
                aria-label="Ulubione"
                // Замінили тінь на акуратну рамку, зробили ідеальний квадрат (w-11 h-11)
                className="flex h-11 w-11 items-center justify-center rounded-2xl border border-gray-200 bg-white text-red-500 transition-all hover:border-gray-300 hover:bg-gray-50 active:scale-95"
              >
                <Heart size={20} className="text-red-500" />
              </Link>

              {!session ? (
                <ProfileButton
                  compact
                  onClickSignIn={() => setOpenAuthModal(true)}
                />
              ) : (
                <Link href="/profile">
                  <ProfileButton compact />
                </Link>
              )}
              <CartButton />
            </div>
          </div>
        </div>

        {/* Розгорнутий пошук — по центру панелі, поверх затемненої сторінки */}
        {searchOpen && isScrolled && (
          // Без transform: він обмежив би затемнення (fixed) розмірами цього блоку
          <div className="pointer-events-none absolute inset-0 z-40 hidden items-center justify-center px-6 lg:flex">
            <div className="pointer-events-auto flex w-full max-w-2xl items-center gap-2">
              <SearchInput
                autoFocus
                onClose={closeSearch}
                className="h-11 min-w-0 bg-gray-100"
              />
              <button
                type="button"
                onClick={closeSearch}
                aria-label="Zamknij wyszukiwanie"
                className="relative z-40 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-gray-500 shadow-md transition-colors hover:text-primary"
              >
                <X size={20} />
              </button>
            </div>
          </div>
        )}

        <AuthModal
          open={openAuthModal}
          onClose={() => setOpenAuthModal(false)}
        />
      </div>
    </>
  );
};

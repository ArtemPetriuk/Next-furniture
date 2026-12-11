"use client";

import { cn } from "@/lib/utils";
import React, { useEffect, useState } from "react";
import { Categories } from "./categories";
import { SortPopup } from "./sort-popup";
import { CartButton } from "./cart-button";
import { ProfileButton } from "./profile-button";
import { Category } from "@prisma/client";
import { AuthModal } from "./modals/auth-modal";
import Link from "next/link";
import Image from "next/image";
import { SearchInput } from "./search-input";
import { useSession } from "next-auth/react";
import { Heart } from "lucide-react";

interface Props {
  categories: Category[];
  className?: string;
}

export const TopBar: React.FC<Props> = ({ categories, className }) => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [openAuthModal, setOpenAuthModal] = useState(false);
  const { data: session } = useSession();

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 200) {
        setIsScrolled(true);
      } else {
        setIsScrolled(false);
      }
    };

    handleScroll();

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <div
      className={cn(
        "z-10 bg-white shadow-lg shadow-black/5 transition-all lg:sticky lg:top-0",
        isScrolled ? "py-3 lg:py-5" : "py-3 lg:py-6",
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
        <div className="flex flex-1 items-center overflow-hidden">
          <div
            className={cn(
              "hidden items-center transition-all duration-300 lg:flex",
              isScrolled
                ? "opacity-150 mr-8 w-auto flex-shrink-0"
                : "w-0 overflow-hidden opacity-0",
            )}
          >
            <Link href="/" className="flex items-center gap-4">
              <Image
                src="/images/logo1.png"
                alt="Logo"
                width={50}
                height={50}
                className="object-contain"
              />
              <div className="flex flex-col">
                <h1 className="whitespace-nowrap text-lg font-black uppercase leading-none text-black">
                  Next Furniture
                </h1>
                <p className="mt-1 whitespace-nowrap text-[11px] font-medium leading-none text-gray-400">
                  wygodniej się nie da
                </p>
              </div>
            </Link>
          </div>

          {/* На телефоні категорії гортаються вбік */}
          <div className="no-scrollbar min-w-0 flex-1 overflow-x-auto">
            <Categories items={categories} />
          </div>
        </div>

        {/* ПРАВА ЧАСТИНА */}
        <div className="ml-auto flex flex-shrink-0 items-center gap-2 bg-white pl-3 lg:gap-4 lg:pl-5">
          {/* Пошук */}
          <div
            className={cn(
              "hidden overflow-hidden transition-all duration-300 ease-in-out lg:block",
              isScrolled
                ? "mr-2 w-64 overflow-visible opacity-100"
                : "w-0 overflow-hidden opacity-0",
            )}
          >
            <SearchInput className="h-11 bg-gray-100" />
          </div>

          {/* Сортування */}
          <div className="origin-right scale-95 transition-transform hover:scale-100">
            <SortPopup
              className={cn(
                isScrolled && "gap-1 px-3 [&>b:first-of-type]:hidden",
              )}
            />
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
            {/* 👇 ВИПРАВЛЕНА КНОПКА "УЛЮБЛЕНІ" */}
            <Link
              href="/favorites"
              // Замінили тінь на акуратну рамку, зробили ідеальний квадрат (w-11 h-11)
              className="flex h-11 w-11 items-center justify-center rounded-2xl border border-gray-200 bg-white text-red-500 transition-all hover:border-gray-300 hover:bg-gray-50 active:scale-95"
            >
              <Heart size={20} className="text-red-500" />
            </Link>

            {!session ? (
              <ProfileButton onClickSignIn={() => setOpenAuthModal(true)} />
            ) : (
              <Link href="/profile">
                <ProfileButton />
              </Link>
            )}
            <CartButton />
          </div>
        </div>
      </div>

      <AuthModal open={openAuthModal} onClose={() => setOpenAuthModal(false)} />
    </div>
  );
};

"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Heart } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { SearchInput } from "./search-input";
import { ProfileButton } from "./profile-button";
import { AuthModal } from "./modals/auth-modal";

const SHOW_AFTER_SCROLL = 200;

/** Сюди головна сторінка пускає рядок фільтрів (MobileCatalogBar) */
export const MOBILE_BAR_SLOT_ID = "mobile-sticky-bar-slot";

// Компактна панель для телефонів і планшетів: з'являється зверху, коли хедер
// вже прокручено. Кошик живе в плаваючій кнопці знизу (MobileCartButton).
export const MobileStickyBar: React.FC = () => {
  const [visible, setVisible] = useState(false);
  const [openAuthModal, setOpenAuthModal] = useState(false);

  useEffect(() => {
    const handleScroll = () => setVisible(window.scrollY > SHOW_AFTER_SCROLL);

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <>
      <div
        className={cn(
          "fixed inset-x-0 top-0 z-40 border-b bg-white/95 shadow-lg shadow-black/5 backdrop-blur transition-all duration-300 lg:hidden",
          visible ? "visible translate-y-0" : "invisible -translate-y-full",
        )}
      >
        <div className="flex items-center gap-2 px-4 py-2 sm:gap-3 sm:px-6">
          <Link href="/" aria-label="Next Furniture – strona główna" className="shrink-0">
            <Image
              src="/images/logo1.png"
              alt=""
              width={40}
              height={40}
              className="h-10 w-10 object-contain"
            />
          </Link>

          {/* Без закриття при прокрутці: на телефоні клавіатура сама прокручує сторінку */}
          <SearchInput removeScrollListener className="min-w-0" />

          <Link href="/favorites" aria-label="Ulubione" className="shrink-0">
            <Button
              variant="outline"
              className="rounded-xl border-gray-200 px-3 hover:border-red-200 hover:bg-red-50 hover:text-red-500"
            >
              <Heart size={16} />
            </Button>
          </Link>

          <div className="shrink-0">
            <ProfileButton onClickSignIn={() => setOpenAuthModal(true)} />
          </div>
        </div>

        {/* На головній сюди потрапляє рядок фільтрів (MobileCatalogBar) */}
        <div id={MOBILE_BAR_SLOT_ID} />
      </div>

      <AuthModal open={openAuthModal} onClose={() => setOpenAuthModal(false)} />
    </>
  );
};

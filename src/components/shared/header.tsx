"use client";

import React, { useState } from "react";
import { cn } from "@/lib/utils";
import { Container } from "@/components/shared/container";
import Image from "next/image";
import Link from "next/link";
import { SearchInput } from "./search-input";
import { CartButton } from "./cart-button";
import { AuthModal } from "./modals/auth-modal";
import { ProfileButton } from "./profile-button";
import { Heart } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
  className?: string;
  hasSearch?: boolean;
  hasCart?: boolean;
}

export const Header: React.FC<Props> = ({
  hasSearch = true,
  hasCart = true,
  className,
}) => {
  const [openAuthModal, setOpenAuthModal] = useState(false);

  return (
    <header className={cn("border-b", className)}>
      {/* До lg: логотип і кнопки в першому рядку, пошук — у другому */}
      <Container className="flex flex-wrap items-center justify-between gap-y-4 py-4 lg:flex-nowrap lg:py-8">
        {/* Логотип */}
        <Link href="/" className="shrink-0">
          <div className="flex items-center space-x-0">
            <Image
              src="/images/logo1.png"
              alt=""
              width={65}
              height={65}
              priority
              className="inline-block h-11 w-11 md:h-[65px] md:w-[65px]"
            />
            <div className="inline-block">
              <p className="whitespace-nowrap text-base font-black uppercase md:text-lg">
                Next Furniture
              </p>
              <p className="hidden text-sm leading-3 text-gray-600 sm:block">
                wygodniej się nie da
              </p>
            </div>
          </div>
        </Link>

        {/* Пошук */}
        {hasSearch && (
          <div className="order-last w-full lg:order-none lg:mx-10 lg:w-auto lg:flex-1">
            <SearchInput />
          </div>
        )}

        {/* Права частина */}
        <div className="flex items-center gap-2 sm:gap-3">
          <AuthModal
            open={openAuthModal}
            onClose={() => setOpenAuthModal(false)}
          />

          {/* Ulubione */}
          {/* Посилання у вигляді кнопки (asChild), а не кнопка всередині посилання */}
          <Button
            asChild
            variant="outline"
            className="flex items-center gap-2 rounded-xl border-gray-200 px-3 transition-all hover:border-red-200 hover:bg-red-50 hover:text-red-500 sm:px-4"
          >
            <Link href="/favorites" aria-label="Ulubione">
              <Heart size={16} />
              <span className="hidden font-bold sm:inline">Ulubione</span>
            </Link>
          </Button>

          <ProfileButton onClickSignIn={() => setOpenAuthModal(true)} />

          {hasCart && <CartButton />}
        </div>
      </Container>
    </header>
  );
};

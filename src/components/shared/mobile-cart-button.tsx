"use client";

import React, { useEffect, useState } from "react";
import { ShoppingCart } from "lucide-react";
import { cn } from "@/lib/utils";
import { CartDrawer } from "./cart-drawer";
import { useCartStore } from "./store";

const SHOW_AFTER_SCROLL = 200;

// Плаваюча кнопка кошика для телефонів і планшетів: з'являється, коли хедер
// з кнопкою кошика вже прокручено. Праворуч лишається місце для кнопки чату.
export const MobileCartButton: React.FC = () => {
  const totalAmount = useCartStore((state) => state.totalAmount);
  const itemsCount = useCartStore((state) => state.items.length);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => setVisible(window.scrollY > SHOW_AFTER_SCROLL);

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <CartDrawer>
      <button
        type="button"
        aria-label="Koszyk"
        tabIndex={visible ? 0 : -1}
        aria-hidden={!visible}
        className={cn(
          "fixed bottom-4 left-4 right-[88px] z-40 flex h-14 max-w-sm items-center justify-between gap-3 rounded-2xl bg-primary px-5 text-white shadow-xl shadow-primary/30 transition-all duration-300 active:scale-[0.98] lg:hidden",
          visible
            ? "translate-y-0 opacity-100"
            : "pointer-events-none translate-y-24 opacity-0",
        )}
      >
        <span className="flex items-center gap-2 font-bold">
          <span className="relative">
            <ShoppingCart className="h-5 w-5" strokeWidth={2} />
            {itemsCount > 0 && (
              <span className="absolute -right-2.5 -top-2.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1 text-xs font-bold text-primary">
                {itemsCount}
              </span>
            )}
          </span>
          <span className="ml-1">Koszyk</span>
        </span>
        <b className="whitespace-nowrap">{totalAmount || 0} zł</b>
      </button>
    </CartDrawer>
  );
};

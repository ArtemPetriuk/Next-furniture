"use client";

import React, { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";
import { cn } from "@/lib/utils";

/** Приблизно екран прокрутки — тоді вже є куди повертатися */
const SHOW_AFTER_SCROLL = 600;

// Кнопка «нагору» ліворуч від кнопки чату (чат: 56px, bottom/right 16px).
// Лише від lg: на телефоні цей кут займає плаваюча кнопка кошика.
export const ScrollToTopButton: React.FC = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => setVisible(window.scrollY > SHOW_AFTER_SCROLL);

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const scrollToTop = () => {
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  };

  return (
    <button
      type="button"
      onClick={scrollToTop}
      aria-label="Przewiń na górę"
      title="Na górę"
      tabIndex={visible ? 0 : -1}
      aria-hidden={!visible}
      className={cn(
        "fixed bottom-5 right-[88px] z-40 hidden h-12 w-12 items-center justify-center rounded-full border border-primary/20 bg-white text-primary shadow-lg shadow-black/10 transition-all duration-300 hover:-translate-y-0.5 hover:bg-primary hover:text-white active:scale-95 lg:flex",
        visible
          ? "translate-y-0 opacity-100"
          : "pointer-events-none translate-y-4 opacity-0",
      )}
    >
      <ArrowUp size={20} strokeWidth={2.5} />
    </button>
  );
};

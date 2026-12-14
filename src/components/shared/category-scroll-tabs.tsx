"use client";

import React from "react";
import { cn } from "@/lib/utils";
import type { FurnitureType } from "./furniture-type-chips";

interface Props {
  items: FurnitureType[];
  /** Секція, яку зараз видно; null — ми ще над першою */
  activeId: number | null;
  /** null — «Wszystkie», тобто початок каталогу */
  onSelect: (item: FurnitureType | null) => void;
  className?: string;
}

/**
 * Рядок «Wszystkie / Sofy / Stoły / …» на телефоні й планшеті. Це навігація,
 * а не фільтр: кнопка прокручує сторінку до секції, товари лишаються всі.
 */
export const CategoryScrollTabs: React.FC<Props> = ({
  items,
  activeId,
  onSelect,
  className,
}) => {
  const scrollerRef = React.useRef<HTMLElement>(null);

  // Активна кнопка сама під'їжджає в поле зору. Гортаємо лише рядок (scrollTo),
  // а не scrollIntoView, щоб не перервати плавну прокрутку сторінки.
  React.useEffect(() => {
    const el = scrollerRef.current;
    const tab = el?.querySelector<HTMLElement>("[aria-current]");
    if (!el || !tab) return;
    el.scrollTo({
      left: tab.offsetLeft - (el.clientWidth - tab.offsetWidth) / 2,
      behavior: "smooth",
    });
  }, [activeId]);

  const tab = (item: FurnitureType | null) => {
    const active = activeId === (item?.id ?? null);
    return (
      <a
        key={item?.id ?? "all"}
        href={`#${item?.name ?? "katalog"}`}
        aria-current={active ? "true" : undefined}
        onClick={(e) => {
          e.preventDefault();
          onSelect(item);
        }}
        className={cn(
          "flex h-9 shrink-0 items-center whitespace-nowrap rounded-full border px-4 text-sm font-semibold transition-colors active:scale-95",
          active
            ? "border-primary bg-primary text-white shadow-sm shadow-primary/25"
            : "border-gray-200 bg-white text-gray-700 hover:border-primary/40 hover:text-primary",
        )}
      >
        {item?.name ?? "Wszystkie"}
      </a>
    );
  };

  return (
    <nav
      ref={scrollerRef}
      aria-label="Kategorie"
      className={cn(
        // relative: offsetLeft кнопок рахується від цього рядка
        "no-scrollbar relative flex gap-2 overflow-x-auto pr-6 [mask-image:linear-gradient(to_right,black_calc(100%-24px),transparent)]",
        className,
      )}
    >
      {tab(null)}
      {items.map(tab)}
    </nav>
  );
};

"use client";

import React from "react";
import { cn } from "@/lib/utils";
import { useCategoryStore } from "./store/category";

interface Props {
  items: { id: number; name: string }[];
  /** Категорії, які є в поточних результатах; решта — сірі й неактивні */
  availableIds?: number[];
  className?: string;
}

const HEADER_OFFSET = 120;

/**
 * Вкладки категорій. Якщо всі не влазять, рядок гортається вбік:
 * краї плавно гаснуть, а активна вкладка сама під'їжджає в поле зору.
 */
export const Categories: React.FC<Props> = ({
  items,
  availableIds,
  className,
}) => {
  const categoryActiveId = useCategoryStore((state) => state.activeId);
  const scrollerRef = React.useRef<HTMLDivElement>(null);
  const [fade, setFade] = React.useState({ left: false, right: false });

  const updateFade = React.useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const left = el.scrollLeft > 1;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
    setFade((prev) =>
      prev.left === left && prev.right === right ? prev : { left, right },
    );
  }, []);

  React.useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    updateFade();
    const observer = new ResizeObserver(updateFade);
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    return () => observer.disconnect();
  }, [updateFade, items.length]);

  // Тримаємо активну вкладку видимою. Гортаємо лише сам рядок (scrollTo),
  // а не scrollIntoView, щоб не перервати плавну прокрутку сторінки.
  React.useEffect(() => {
    const el = scrollerRef.current;
    const tab = el?.querySelector<HTMLElement>(
      `[data-category-id="${categoryActiveId}"]`,
    );
    if (!el || !tab) return;

    const margin = 32;
    const tabLeft = tab.offsetLeft;
    const tabRight = tabLeft + tab.offsetWidth;
    if (tabLeft - margin < el.scrollLeft) {
      el.scrollTo({ left: tabLeft - margin, behavior: "smooth" });
    } else if (tabRight + margin > el.scrollLeft + el.clientWidth) {
      el.scrollTo({
        left: tabRight + margin - el.clientWidth,
        behavior: "smooth",
      });
    }
  }, [categoryActiveId]);

  const mask =
    fade.left && fade.right
      ? "[mask-image:linear-gradient(to_right,transparent,black_40px,black_calc(100%-40px),transparent)]"
      : fade.right
        ? "[mask-image:linear-gradient(to_right,black_calc(100%-40px),transparent)]"
        : fade.left
          ? "[mask-image:linear-gradient(to_right,transparent,black_40px)]"
          : "";

  return (
    <div
      ref={scrollerRef}
      onScroll={updateFade}
      className={cn("no-scrollbar min-w-0 overflow-x-auto", mask, className)}
    >
      <nav
        aria-label="Kategorie"
        className="inline-flex gap-1 rounded-2xl bg-gray-50 p-1"
      >
        {items.map(({ name, id }) => {
          const missing =
            availableIds !== undefined && !availableIds.includes(id);
          // Цього типу немає серед результатів: вкладка лишається на місці
          // (панель не стрибає), але сіра й нікуди не веде
          if (missing) {
            return (
              <span
                key={id}
                aria-disabled="true"
                title="Brak produktów dla wybranych filtrów"
                className="flex h-11 shrink-0 cursor-default select-none items-center whitespace-nowrap rounded-2xl px-4 font-bold text-gray-300 transition-all sm:px-5 lg:px-4"
              >
                {name}
              </span>
            );
          }
          return (
            <a
              key={id}
              data-category-id={id}
              aria-current={categoryActiveId === id ? "true" : undefined}
              className={cn(
                "flex h-11 shrink-0 cursor-pointer items-center whitespace-nowrap rounded-2xl px-4 font-bold transition-all sm:px-5 lg:px-4",
                categoryActiveId === id &&
                  "bg-primary text-white shadow-md shadow-primary/25",
              )}
              href={`/#${name}`}
              onClick={(e) => {
                // На головній — плавно до секції; без перезавантаження
                const section = document.getElementById(name);
                if (!section) return;
                e.preventDefault();
                window.scrollTo({
                  top:
                    section.getBoundingClientRect().top +
                    window.scrollY -
                    HEADER_OFFSET,
                  behavior: "smooth",
                });
              }}
            >
              {name}
            </a>
          );
        })}
      </nav>
    </div>
  );
};

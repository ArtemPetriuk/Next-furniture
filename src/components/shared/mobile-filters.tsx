"use client";

import React, { Suspense } from "react";
import { createPortal } from "react-dom";
import { SlidersHorizontal } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Filters } from "./filters";
import { CategoryScrollTabs } from "./category-scroll-tabs";
import type { FurnitureType } from "./furniture-type-chips";
import { sortOptions } from "./sort-popup";
import { useFilters } from "../hooks/use-filters";
import { useSectionScroll } from "../hooks/use-section-scroll";
import { useUpdateSearch } from "../hooks/use-update-search";
import { MOBILE_BAR_SLOT_ID } from "./mobile-sticky-bar";

/** Сортування в шторці: на телефоні окремої кнопки для нього немає */
const SortChips: React.FC = () => {
  const searchParams = useSearchParams();
  const updateSearch = useUpdateSearch();
  const activeSort = searchParams.get("sortBy") || "rating";

  const onSelect = (value: string) =>
    updateSearch((params) => params.set("sortBy", value));

  return (
    <div className="mb-6">
      <p className="mb-3 text-sm font-bold">Sortowanie</p>
      <div className="flex flex-wrap gap-2">
        {sortOptions.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={activeSort === option.value}
            onClick={() => onSelect(option.value)}
            className={cn(
              "h-9 rounded-full border px-4 text-sm font-semibold transition-colors",
              activeSort === option.value
                ? "border-primary bg-primary/10 text-primary"
                : "border-gray-200 bg-white text-gray-700",
            )}
          >
            {option.name}
          </button>
        ))}
      </div>
    </div>
  );
};

interface MobileFiltersProps {
  categories: FurnitureType[];
  /** Скільки фільтрів увімкнено — показуємо на кнопці */
  activeCount: number;
}

/**
 * Кнопка «Filtry» для телефона й планшета: відкриває шторку з сортуванням
 * і тими самими фільтрами, що й бічна панель на десктопі.
 */
export const MobileFilters: React.FC<MobileFiltersProps> = ({
  categories,
  activeCount,
}) => (
  <Sheet>
    <SheetTrigger asChild>
      <Button
        variant="outline"
        className={cn(
          "h-9 shrink-0 gap-2 rounded-full px-4 font-bold",
          activeCount > 0
            ? "border-primary bg-primary/10 text-primary hover:bg-primary/15"
            : "border-gray-200 bg-white text-gray-800",
        )}
      >
        <SlidersHorizontal size={16} />
        Filtry
        {activeCount > 0 && (
          <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-primary px-1.5 text-xs text-white">
            {activeCount}
          </span>
        )}
      </Button>
    </SheetTrigger>

    <SheetContent
      side="left"
      className="flex w-[88vw] max-w-sm flex-col gap-0 bg-white p-0"
    >
      {/* Заголовок для читачів екрана; видимий заголовок рендерить Filters */}
      <SheetTitle className="sr-only">Filtry i sortowanie</SheetTitle>

      <div className="flex-1 overflow-y-auto p-6 pt-12">
        <Suspense>
          <SortChips />
          <Filters categories={categories} />
        </Suspense>
      </div>

      <div className="border-t bg-white p-4">
        <SheetClose asChild>
          <Button className="h-12 w-full rounded-2xl text-base font-bold">
            Pokaż produkty
          </Button>
        </SheetClose>
      </div>
    </SheetContent>
  </Sheet>
);

/**
 * Рядок «Filtry + категорії» для телефона й планшета: живе в закріпленій
 * панелі зверху, а з `inline` стоїть ще й над товарами. Категорії лише
 * прокручують до своєї секції; фільтр за типом меблів — у шторці «Filtry».
 */
export const MobileCatalogBar: React.FC<{
  /** Усі типи меблів — для фільтрів у шторці */
  categories: FurnitureType[];
  /** Категорії, секції яких зараз є на сторінці */
  sections: FurnitureType[];
  /** Показати рядок і над товарами, а не лише в закріпленій панелі */
  inline?: boolean;
}> = ({ categories, sections, inline = false }) => {
  const filters = useFilters();
  const searchParams = useSearchParams();
  // Початок списку товарів; без `inline` це порожній блок
  const listStartRef = React.useRef<HTMLDivElement>(null);
  const [slot, setSlot] = React.useState<HTMLElement | null>(null);

  React.useEffect(() => {
    setSlot(document.getElementById(MOBILE_BAR_SLOT_ID));
  }, []);

  const { activeId, scrollToSection } = useSectionScroll(
    sections,
    slot?.parentElement ?? null,
    () => Boolean(slot?.offsetParent), // null — десктоп, панель схована
  );

  // Фільтр змінили з закріпленої панелі глибоко внизу: список став іншим
  // (часто коротшим), тож повертаємо до його початку, а не лишаємо у футері
  const search = searchParams.toString();
  const prevSearch = React.useRef(search);
  React.useEffect(() => {
    if (search === prevSearch.current) return;
    prevSearch.current = search;

    const listStart = listStartRef.current;
    const stickyBar = slot?.parentElement;
    if (!listStart || !stickyBar || !slot?.offsetParent) return; // десктоп

    const listTop =
      listStart.getBoundingClientRect().bottom +
      window.scrollY +
      16 -
      stickyBar.offsetHeight;
    if (window.scrollY > listTop) {
      window.scrollTo({ top: listTop, behavior: "smooth" });
    }
  }, [search, slot]);

  const bar = (
    <div className="flex items-center gap-2">
      <MobileFilters
        categories={categories}
        activeCount={filters.activeCount}
      />
      {sections.length > 0 && (
        <CategoryScrollTabs
          items={sections}
          activeId={activeId}
          onSelect={scrollToSection}
          className="min-w-0 flex-1"
        />
      )}
    </div>
  );

  return (
    <>
      <div ref={listStartRef} className={cn("lg:hidden", inline && "mb-8")}>
        {inline && bar}
      </div>
      {slot &&
        createPortal(<div className="px-4 pb-2 sm:px-6">{bar}</div>, slot)}
    </>
  );
};

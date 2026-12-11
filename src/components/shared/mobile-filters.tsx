"use client";

import React, { Suspense } from "react";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Filters } from "./filters";

/**
 * Фільтри для телефона і планшета: кнопка відкриває шторку зліва з тими
 * самими фільтрами, що й бічна панель на десктопі (стан живе в URL,
 * тому обидва варіанти завжди синхронні).
 */
export const MobileFilters: React.FC<{ className?: string }> = ({
  className,
}) => (
  <Sheet>
    <SheetTrigger asChild>
      <Button
        variant="outline"
        className={cn(
          "h-11 gap-2 rounded-2xl border-gray-200 bg-white px-4 font-bold text-gray-800",
          className,
        )}
      >
        <SlidersHorizontal size={18} />
        Filtry
      </Button>
    </SheetTrigger>

    <SheetContent
      side="left"
      className="w-[88vw] max-w-sm overflow-y-auto bg-white p-6 pt-12"
    >
      {/* Заголовок для читачів екрана; видимий заголовок рендерить Filters */}
      <SheetTitle className="sr-only">Filtrowanie</SheetTitle>
      <Suspense>
        <Filters />
      </Suspense>
    </SheetContent>
  </Sheet>
);

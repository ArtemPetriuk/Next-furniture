"use client";

import React from "react";
import { cn } from "@/lib/utils";

export interface FurnitureType {
  id: number;
  name: string;
}

interface Props {
  items: FurnitureType[];
  /** Вибрані id категорій (рядками, як в URL) */
  selected: Set<string>;
  onToggle: (id: string) => void;
  onClear: () => void;
  /** Один рядок, що гортається вбік (панель на телефоні), замість переносу */
  scroll?: boolean;
  className?: string;
}

/** Кнопки «Wszystkie / Sofy / Krzesła / …»: швидкий фільтр за типом меблів. */
export const FurnitureTypeChips: React.FC<Props> = ({
  items,
  selected,
  onToggle,
  onClear,
  scroll = false,
  className,
}) => {
  const chip = (active: boolean) =>
    cn(
      "flex h-9 shrink-0 items-center whitespace-nowrap rounded-full border px-4 text-sm font-semibold transition-colors active:scale-95",
      active
        ? "border-primary bg-primary text-white shadow-sm shadow-primary/25"
        : "border-gray-200 bg-white text-gray-700 hover:border-primary/40 hover:text-primary",
    );

  return (
    <div
      role="group"
      aria-label="Rodzaj mebli"
      className={cn(
        "flex gap-2",
        scroll
          ? "no-scrollbar overflow-x-auto pr-6 [mask-image:linear-gradient(to_right,black_calc(100%-24px),transparent)]"
          : "flex-wrap",
        className,
      )}
    >
      <button
        type="button"
        aria-pressed={selected.size === 0}
        onClick={onClear}
        className={chip(selected.size === 0)}
      >
        Wszystkie
      </button>

      {items.map(({ id, name }) => {
        const active = selected.has(String(id));
        return (
          <button
            key={id}
            type="button"
            aria-pressed={active}
            onClick={() => onToggle(String(id))}
            className={chip(active)}
          >
            {name}
          </button>
        );
      })}
    </div>
  );
};

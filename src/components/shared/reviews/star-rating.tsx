"use client";

import React, { useState } from "react";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  value: number;
  onChange?: (value: number) => void;
  /** Лише показ оцінки, без вибору */
  disabled?: boolean;
}

const StarIcon: React.FC<{ filled: boolean }> = ({ filled }) => (
  <Star
    aria-hidden="true"
    className={cn(
      "h-7 w-7 transition-colors duration-200",
      filled
        ? "fill-yellow-400 text-yellow-400" // Заповнена зірка
        : "fill-transparent text-gray-300", // Порожня зірка
    )}
  />
);

export const StarRating: React.FC<Props> = ({ value, onChange, disabled }) => {
  // Стан для відслідковування наведення мишки
  const [hoverValue, setHoverValue] = useState(0);

  // Показ оцінки: одна картинка з підписом для читача екрана, а не 5 вимкнених кнопок
  if (disabled) {
    return (
      <div className="flex gap-1" role="img" aria-label={`Ocena: ${value} z 5`}>
        {[1, 2, 3, 4, 5].map((index) => (
          <StarIcon key={index} filled={value >= index} />
        ))}
      </div>
    );
  }

  return (
    <div
      className="flex gap-1"
      role="group"
      aria-label="Twoja ocena"
      // Коли мишка йде з блоку зірок, скидаємо hover
      onMouseLeave={() => setHoverValue(0)}
    >
      {[1, 2, 3, 4, 5].map((index) => (
        <button
          key={index}
          type="button"
          aria-label={`${index} z 5`}
          aria-pressed={value === index}
          onClick={() => onChange?.(index)}
          onMouseEnter={() => setHoverValue(index)}
          className="cursor-pointer transition-transform duration-200 hover:scale-110"
        >
          {/* Зірка зафарбована, якщо індекс ≤ наведеного (мишка на зірках) або ≤ вибраного */}
          <StarIcon filled={(hoverValue || value) >= index} />
        </button>
      ))}
    </div>
  );
};

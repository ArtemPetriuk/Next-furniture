"use client";

import React from "react";
import { updateStock } from "@/app/actions/update-stock";
import { LOW_STOCK_THRESHOLD } from "@/lib/stock-level";
import { InlineNumberField } from "./inline-number-field";

interface Props {
  id: number;
  initialStock: number;
}

// Колір рамки підказує рівень залишку ще до збереження
const stockTone = (value: number) =>
  value <= 0
    ? "border-red-200 bg-red-50/50 focus-within:border-red-400 focus-within:ring-red-500/10"
    : value <= LOW_STOCK_THRESHOLD
      ? "border-amber-200 bg-amber-50/50 focus-within:border-amber-400 focus-within:ring-amber-500/10"
      : "border-gray-200 focus-within:border-violet-500 focus-within:ring-violet-500/10";

export const StockInput: React.FC<Props> = ({ id, initialStock }) => (
  <InlineNumberField
    initialValue={initialStock}
    suffix="szt."
    label="Stan magazynowy"
    successMessage="Stan magazynowy zaktualizowany"
    validate={(v) =>
      Number.isInteger(v) && v >= 0
        ? null
        : "Ilość musi być liczbą całkowitą ≥ 0"
    }
    save={(v) => updateStock(id, v)}
    toneClassName={stockTone}
  />
);

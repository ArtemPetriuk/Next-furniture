"use client";

import React from "react";
import { updatePrice } from "@/app/actions/update-prise";
import { InlineNumberField } from "./inline-number-field";

interface Props {
  id: number;
  initialPrice: number;
}

export const PriceInput: React.FC<Props> = ({ id, initialPrice }) => (
  <InlineNumberField
    initialValue={initialPrice}
    suffix="zł"
    label="Cena"
    successMessage="Cena zaktualizowana"
    validate={(v) =>
      Number.isInteger(v) && v > 0
        ? null
        : "Cena musi być liczbą całkowitą większą od 0"
    }
    save={(v) => updatePrice(id, v)}
  />
);

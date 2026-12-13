"use client";

import React from "react";
import { cn } from "@/lib/utils";
import { Additionally } from "@prisma/client";

import * as CartItem from "./cart-item-details";
import { CartItemProps } from "./cart-item-details/cart-item-details.types";
import { CountButton } from "./count-button";
import { Trash2Icon } from "lucide-react";

interface Props extends CartItemProps {
  className?: string;
  onClickCountButton?: (type: "plus" | "minus") => void;
  onClickRemove?: () => void;
  additionally?: Additionally[];
  maxQuantity?: number;
}

export const CartDrawerItem: React.FC<Props> = ({
  imageUrl,
  name,
  price,
  quantity,
  details,
  disabled,
  className,
  onClickRemove,
  onClickCountButton,
  additionally,
  maxQuantity,
}) => {
  const additionallyPrice = additionally
    ? additionally.reduce((sum, item) => sum + item.price, 0)
    : 0;
  const totalPrice = (price + additionallyPrice) * quantity;

  return (
    <div
      className={cn(
        "flex gap-6 bg-white p-5",
        {
          "pointer-events-none opacity-50": disabled,
        },
        className,
      )}
    >
      <CartItem.Image src={imageUrl} />

      <div className="flex-1">
        <CartItem.Info name={name} details={details} />

        {maxQuantity !== undefined && quantity > maxQuantity && (
          <p className="mt-2 text-xs font-medium text-red-500">
            {maxQuantity > 0
              ? `Dostępne tylko ${maxQuantity} szt. — zmniejsz ilość`
              : "Brak w magazynie — usuń z koszyka"}
          </p>
        )}

        <hr className="my-3" />

        <div className="flex items-center justify-between">
          <CountButton
            onClick={onClickCountButton}
            value={quantity}
            max={maxQuantity}
          />

          <div className="flex items-center gap-3">
            <CartItem.Price value={totalPrice} />
            <button
              type="button"
              onClick={onClickRemove}
              aria-label={`Usuń z koszyka: ${name}`}
              className="rounded text-gray-400 hover:text-gray-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <Trash2Icon size={16} aria-hidden />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

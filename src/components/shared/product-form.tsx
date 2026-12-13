"use client";

import React from "react";
import toast from "react-hot-toast";
import { ChooseFurnitureForm } from "./choose-furniture-form";
import { ProductWithRelations } from "../../../@types/prisma";
import { useCartStore } from "./store/cart";

interface Props {
  product: ProductWithRelations;
  onSubmit?: VoidFunction;
  /** Показати умови доставки й повернення під кнопкою */
  showPurchaseTerms?: boolean;
  /** Тег назви товару (h1 на сторінці товару) */
  titleAs?: "h1" | "h3";
  /** Тост «Dodano do koszyka»; не потрібен, якщо після додавання відкривається кошик */
  showSuccessToast?: boolean;
}

export const ProductForm: React.FC<Props> = ({
  product,
  onSubmit: _onSubmit,
  showPurchaseTerms,
  titleAs,
  showSuccessToast = true,
}) => {
  const addCartItem = useCartStore((s) => s.addCartItem);
  const loading = useCartStore((s) => s.loading);

  const firstItem = product.items[0];

  // Форма меблів, якщо в товару є варіанти (опції лежать у самому product)
  const isFurnitureForm = Boolean(product.items.length > 0);

  const onSubmit = async (
    productItemId?: number,
    additionally?: number[],
    colorId?: number,
  ) => {
    try {
      const itemId = productItemId ?? firstItem?.id;

      if (!itemId) {
        toast.error("Brak ID wariantu produktu");
        return;
      }

      await addCartItem({
        productItemId: itemId,
        additionally,
        colorId,
      });

      // Стор не кидає помилок, а ставить прапорець error (+ текст від сервера)
      const { error, errorMessage } = useCartStore.getState();
      if (error) {
        toast.error(errorMessage ?? "Nie udało się dodać produktu do koszyka");
        return;
      }

      if (showSuccessToast) {
        toast.success(`Dodano do koszyka: ${product.name}`);
      }

      // Закриття модалки та навігацію вирішує батьківський компонент
      if (_onSubmit) {
        _onSubmit();
      }
    } catch (err) {
      toast.error("Nie udało się dodać produktu do koszyka");
      console.error(err);
    }
  };

  if (isFurnitureForm) {
    return (
      <ChooseFurnitureForm
        imageUrl={product.imageUrl}
        name={product.name}
        description={product.description}
        additionally={product.additionally}
        items={product.items}
        onSubmit={onSubmit}
        loading={loading}
        id={product.id}
        colors={product.colors}
        images={product.images}
        colorImages={product.colorImages}
        showPurchaseTerms={showPurchaseTerms}
        titleAs={titleAs}
      />
    );
  }

  // Fallback (це та сама чорна кнопка, яку ти бачив)
  return (
    <div className="flex h-full items-center justify-center p-10">
      <button
        disabled={loading}
        onClick={() => onSubmit()}
        className="rounded-xl bg-black px-6 py-3 font-bold text-white"
      >
        Dodaj do koszyka (Prosty produkt)
      </button>
    </div>
  );
};

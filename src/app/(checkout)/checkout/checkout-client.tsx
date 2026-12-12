"use client";

import React, { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  checkoutFormSchema,
  CheckoutFormValues,
} from "@/components/shared/checkout/checkout-form-schema";
import { Container } from "@/components/shared/container";
import { useCartStore } from "@/components/shared/store/cart";
import { toast } from "sonner";
import { CheckoutCart } from "@/components/shared/checkout/checkout-cart";
import { CheckoutPersonalForm } from "@/components/shared/checkout/checkout-personal-form";
import { CheckoutAddressForm } from "@/components/shared/checkout/checkout-address-form";
import { CheckoutSidebar } from "@/components/shared/checkout/checkout-sidebar";
import { CheckoutDeliveryMethod } from "@/components/shared/checkout/checkout-delivery-method";
import { DELIVERY_OPTIONS } from "@/lib/delivery";

interface Props {
  userData: CheckoutFormValues;
}

export function CheckoutClient({ userData }: Props) {
  const {
    items,
    totalAmount,
    updateItemQuantity,
    removeCartItem,
    fetchCartItems,
    loading,
  } = useCartStore();
  const [mounted, setMounted] = useState(false);

  const form = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutFormSchema),
    defaultValues: userData, // 🔥 Дані підтягуються, але їх МОЖНА змінювати
  });
  const [isMontage, setIsMontage] = React.useState(false);
  const deliveryMethod = form.watch("deliveryMethod");
  const toCustomer = DELIVERY_OPTIONS[deliveryMethod].toCustomer;
  // Монтаж роблять у клієнта вдома, тож при самовивозі його немає
  const montageEnabled = isMontage && toCustomer;

  useEffect(() => {
    setMounted(true);
    fetchCartItems();
  }, [fetchCartItems]);

  // Чи є в кошику рядки, яких більше, ніж на складі
  const hasStockIssue = items.some((item) => item.quantity > item.maxQuantity);

  const onClickCountButton = async (
    id: number,
    quantity: number,
    type: "plus" | "minus",
  ) => {
    await updateItemQuantity(id, type === "plus" ? quantity + 1 : quantity - 1);

    const { error, errorMessage } = useCartStore.getState();
    if (error) {
      toast.error(errorMessage ?? "Nie udało się zmienić ilości");
    }
  };

  const onSubmit = async (data: CheckoutFormValues) => {
    if (hasStockIssue) {
      toast.error("Zmniejsz ilość produktów, których brakuje w magazynie");
      return;
    }

    try {
      // Відправляємо саме ті дані, які користувач бачить в інпутах
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // Об'єднуємо дані форми (data) та стан монтажу (isMontage) в один об'єкт
        body: JSON.stringify({
          ...data,
          isMontageEnabled: montageEnabled,
        }),
      });

      const responseData = await response.json().catch(() => ({}));
      if (response.ok && responseData.url) {
        location.href = responseData.url; // Перехід на Stripe
        return;
      }

      // 4xx — зрозуміле повідомлення від сервера (склад, порожній кошик);
      // 5xx — технічна помилка, її текст клієнту не показуємо
      const clientMessage =
        response.status >= 400 && response.status < 500
          ? responseData.message || responseData.error
          : null;
      toast.error(clientMessage || "Nie udało się stworzyć zamówienia");

      // Стан складу міг змінитися — підтягуємо актуальний кошик
      if (response.status === 409) {
        fetchCartItems();
      }
    } catch (err) {
      toast.error("Nie udało się stworzyć zamówienia");
    }
  };

  if (!mounted) return null;

  return (
    <Container className="mb-20 mt-10">
      <div className="mb-8 flex items-end justify-between border-b border-gray-100 pb-5">
        <div>
          <p className="mb-1 text-sm font-medium uppercase tracking-widest text-gray-500">
            Składanie zamówienia
          </p>
          <h1 className="text-3xl font-extrabold text-gray-900 md:text-4xl">
            Twoje nowe meble
          </h1>
        </div>
      </div>
      <form onSubmit={form.handleSubmit(onSubmit)}>
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-[1fr_420px]">
          <div className="flex flex-col gap-12">
            <CheckoutCart
              items={items}
              loading={loading}
              onClickCountButton={onClickCountButton}
              removeCartItem={removeCartItem}
              isMontageEnabled={montageEnabled}
              setIsMontageEnabled={setIsMontage}
              montageAvailable={toCustomer}
            />
            <section className="space-y-8">
              <h2 className="text-2xl font-bold">2. Dostawa i dane</h2>
              <CheckoutDeliveryMethod form={form} itemsTotal={totalAmount} />
              <CheckoutPersonalForm form={form} />
              <CheckoutAddressForm form={form} showAddress={toCustomer} />
            </section>
          </div>
          <aside className="sticky top-10">
            <CheckoutSidebar
              totalAmount={totalAmount}
              loading={loading}
              isSubmitting={form.formState.isSubmitting}
              isMontageEnabled={montageEnabled}
              deliveryMethod={deliveryMethod}
              disabled={
                loading || form.formState.isSubmitting || hasStockIssue
              }
            />
          </aside>
        </div>
      </form>
    </Container>
  );
}

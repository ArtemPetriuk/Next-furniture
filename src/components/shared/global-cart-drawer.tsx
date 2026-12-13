"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { CartDrawer } from "./cart-drawer";
import { useCartDrawerStore } from "./store/cart-drawer";

// Одна шторка кошика без кнопки: її відкриває useCartDrawerStore.
// Кнопки кошика в шапці й на телефоні мають свої шторки.
export const GlobalCartDrawer: React.FC = () => {
  const open = useCartDrawerStore((s) => s.open);
  const setOpen = useCartDrawerStore((s) => s.setOpen);
  const pathname = usePathname();

  // Перехід на іншу сторінку (напр. до оформлення) закриває кошик,
  // інакше він знову відкрився б після повернення
  React.useEffect(() => {
    setOpen(false);
  }, [pathname, setOpen]);

  return <CartDrawer open={open} onOpenChange={setOpen} />;
};

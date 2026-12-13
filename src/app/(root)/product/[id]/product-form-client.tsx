"use client";

import { ProductForm } from "@/components/shared/product-form";
import { useCartDrawerStore } from "@/components/shared/store/cart-drawer";

export const ProductFormClient = ({ product }: { product: any }) => {
  const openCart = useCartDrawerStore((s) => s.setOpen);

  return (
    <ProductForm
      product={product}
      showPurchaseTerms
      titleAs="h1"
      showSuccessToast={false}
      // Лишаємося на сторінці товару й показуємо кошик з доданим товаром
      onSubmit={() => openCart(true)}
    />
  );
};

"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ProductForm } from "../product-form";
import { ProductWithRelations } from "../../../../@types/prisma";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { useCartStore } from "../store";

interface Props {
  product: ProductWithRelations;
  className?: string;
}

export const ChooseProductModal: React.FC<Props> = ({ product, className }) => {
  const router = useRouter();
  const [open, setOpen] = useState(true);
  const addCartItem = useCartStore((state) => state.addCartItem);

  const handleClose = () => {
    setOpen(false);
    router.back();
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent
        className={cn(
          // На телефоні вікно займає екран і прокручується; від md — як раніше
          "max-h-[calc(100dvh-1.5rem)] w-[calc(100vw-1.5rem)] max-w-[1060px] overflow-y-auto rounded-3xl bg-white p-0 md:min-h-[500px] md:overflow-hidden",
          className,
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <ProductForm product={product} onSubmit={handleClose} />
      </DialogContent>
    </Dialog>
  );
};

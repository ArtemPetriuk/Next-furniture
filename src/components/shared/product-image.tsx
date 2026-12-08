"use client";

import React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Maximize2, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  className?: string;
  imageUrl: string;
  id: number;
  /** Опис фото (зазвичай назва товару). */
  alt?: string;
}

/**
 * Фото товару з повноекранним переглядом.
 * Перегляд — вкладений Radix Dialog: рендериться поверх усієї сторінки (а не в межах
 * модалки з transform/overflow-hidden), Esc закриває лише його, а не всю модалку товару.
 */
export const ProductImage: React.FC<Props> = ({
  className,
  imageUrl,
  alt = "Zdjęcie produktu",
}) => {
  const [isZoomed, setIsZoomed] = React.useState(false);

  return (
    <DialogPrimitive.Root open={isZoomed} onOpenChange={setIsZoomed}>
      <DialogPrimitive.Trigger asChild>
        <button
          type="button"
          aria-label="Powiększ zdjęcie"
          className={cn(
            "group relative flex h-full w-full cursor-zoom-in items-center justify-center focus-visible:outline-none",
            className,
          )}
        >
          {/* object-contain — меблі не обрізаються по краях; key → плавна зміна фото */}
          <img
            key={imageUrl}
            src={imageUrl}
            alt={alt}
            className="max-h-full max-w-full rounded-2xl object-contain shadow-sm transition-transform duration-500 ease-out animate-in fade-in group-hover:scale-[1.02]"
          />

          <span className="absolute bottom-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-gray-700 shadow-md backdrop-blur-sm transition-all duration-200 group-hover:scale-110 group-hover:text-violet-700 group-focus-visible:ring-2 group-focus-visible:ring-violet-600">
            <Maximize2 size={16} />
          </span>
        </button>
      </DialogPrimitive.Trigger>

      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[100] bg-black/90 data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          onClick={() => setIsZoomed(false)}
          className="fixed inset-0 z-[100] flex cursor-zoom-out items-center justify-center p-4 focus:outline-none data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 md:p-10"
        >
          <DialogPrimitive.Title className="sr-only">{alt}</DialogPrimitive.Title>

          <img
            src={imageUrl}
            alt={alt}
            className="h-auto max-h-[90vh] w-auto max-w-full rounded-lg object-contain shadow-2xl"
          />

          <DialogPrimitive.Close
            aria-label="Zamknij"
            className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white/70 transition hover:bg-white/20 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          >
            <X size={28} />
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};

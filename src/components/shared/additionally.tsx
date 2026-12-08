import React from "react";
import { cn } from "@/lib/utils";
import { Check } from "lucide-react";
import Image from "next/image";

interface Props {
  imageUrl: string;
  name: string;
  price: number;
  active?: boolean;
  onClick?: () => void;
  className?: string;
}

export const Additionallys: React.FC<Props> = ({
  className,
  active,
  price,
  name,
  imageUrl,
  onClick,
}) => {
  return (
    <button
      type="button"
      aria-pressed={!!active}
      onClick={onClick}
      className={cn(
        // Рамка є завжди (змінюється лише колір) → картка не «стрибає» при виборі.
        "relative flex w-full flex-col items-center overflow-hidden rounded-xl border bg-white p-1.5 text-center transition-all duration-200 ease-out active:scale-[0.98]",
        active
          ? "border-violet-600 bg-violet-50 shadow-sm ring-1 ring-violet-600/20"
          : "border-gray-200 hover:border-gray-300 hover:shadow-md",
        className,
      )}
    >
      <span
        className={cn(
          "absolute right-2 top-2 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-violet-600 text-white shadow-sm transition-all duration-200 ease-out",
          active ? "scale-100 opacity-100" : "scale-50 opacity-0",
        )}
      >
        <Check size={12} strokeWidth={3} />
      </span>

      {/* object-contain — фото не обрізається і не розтягується */}
      <span className="relative mb-2 flex h-[110px] w-full items-center justify-center overflow-hidden rounded-lg bg-gray-50">
        {imageUrl ? (
          <Image
            src={imageUrl}
            alt={name}
            fill
            sizes="(max-width: 768px) 100vw, 120px"
            className="object-contain p-1"
          />
        ) : (
          <span className="block h-full w-full border border-dashed border-gray-200 bg-gray-100" />
        )}
      </span>

      <span className="mb-0.5 px-1 text-xs leading-tight text-gray-700">
        {name}
      </span>
      <span
        className={cn(
          "mb-1 text-sm font-bold tabular-nums transition-colors",
          active ? "text-violet-700" : "text-gray-900",
        )}
      >
        +{price} zł
      </span>
    </button>
  );
};
